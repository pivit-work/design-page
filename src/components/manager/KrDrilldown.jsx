import { useLayoutEffect, useRef, useState } from 'react';
import KrMemberCard from './KrMemberCard.jsx';
import KrContributionDetail from './KrContributionDetail.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import Button from '../shared/Button.jsx';
import { CheckGlyph } from '../shared/lineIcons.jsx';

/**
 * KrDrilldown — 매니저 KR 드릴다운 탭 본문.
 * Figma 17026:23299 / 17026:24830.
 *
 * data: {
 *   objective, objectives: [{ id, label, title, percent, krCount }],
 *   krs: [{ id, title, percent, status: { label, tone } }],
 *   detail: { subtitle, trend: [{ label, value }], loading?, error? },
 *   contribution: [{ name, percent, color }],
 *   members: [KrMemberCard member + detail],
 * }
 *
 * 선택 상태는 기본적으로 컴포넌트가 들고 있지만(데모), `selectedKrId` /
 * `selectedMemberId` 를 주면 소비자가 제어한다 — 선택이 바뀔 때만 데이터를
 * 새로 불러오기 위해서다.
 *
 * 2026-08-13 PW-93 — 차트 온디맨드 렌더링 (policy §7-6).
 *   · 달성도 추이는 **선택된 KR 1개분만** 마운트한다. 비선택 KR 은 카드의 % 텍스트만.
 *   · Initiative 진행률 바는 **선택된 멤버 카드 1세트만** (KrMemberCard 참조).
 *   · 이미 선택된 항목을 다시 클릭하면 no-op — 콜백을 부르지 않아 재조회가 없다.
 *   · 로딩 중에는 차트와 같은 높이의 스켈레톤, 실패 시 인라인 에러 + [다시 시도].
 *     숫자·진행 바는 실패해도 그대로 보인다.
 *
 * 2026-10-27 — 시안 17026:24830 개정분. 상태는 체크 아이콘(10) + 글자, Key Result 아래는 설명·진행 바 / 달성도 추이
 *   두 단(각 1fr) 으로 나란히, 비선택 팀원 카드는 머리줄만 보인다 (KrMemberCard 참조).
 *
 * 2026-09-07 PW-604 — Objective 축 (policy §7-1-A).
 *   · `data.objectives` 가 **2개 이상**이면 KR 칩 줄 위에 Objective 칩 줄을 한 단 더 그린다.
 *     칩 = `O{n}` · 제목 · **`KR {k}개` 배지** · 진척률. 그 배지가 「분류」를 드러내는 장치라
 *     빼면 어디에 KR 이 몇 개 있는지 다시 안 보인다.
 *   · **1개면 그리지 않는다** — 종전 단일 Objective 카드 그대로다(회귀 없음).
 *   · 위계는 트랙 배경(액센트 틴트)과 선택 칩 좌측 액센트 바로 낸다 — KR 칩과 같은
 *     트랙 문법을 쓰고 새 시각 언어를 만들지 않는다.
 */

const OBJECTIVE_ROW_LIMIT = 4;

const DEFAULT_LABELS = {
  objectiveLabel: '팀 OKR',
  krEyebrow: 'Key Result',
  trendLabel: '달성도 추이',
  goal: '목표 100%',
  contribTitle: (n) => `팀원별 기여 - ${n}명`,
  contribCaption: '기여도 합계',
  chartError: '차트를 불러오지 못했습니다.',
  retry: '다시 시도',
  krEmpty: '팀 KR이 설정되지 않았습니다.',
  membersEmpty: '이 KR에 연결된 팀원이 없습니다.',
  objectiveSummary: (count, krCount) => `Objective ${count}개 · KR ${krCount}개`,
  krCountBadge: (count) => `KR ${count}개`,
  objectiveMore: (count) => `더 보기 +${count}`,
  objectiveLess: '접기',
  // detail — 오른쪽 기여 상세 패널(KrContributionDetail)의 labels 로 그대로 내려간다 (pivit-work PW-3926)
};

/** 상태 표시 — 체크 아이콘 10 + 글자. 색은 tone(success·warning·error·muted)이 정한다. */
function KrStatus({ status }) {
  return (
    <span className={`mgr-kr-status is-${status.tone}`}>
      <CheckGlyph size={10} />
      {status.label}
    </span>
  );
}

/** 달성도 추이 막대 — 날짜가 다 안 들어가면 옆으로 민다. 처음에는 최근 기록이 보인다. */
function KrTrendChart({ trend }) {
  const box = useRef(null);
  const maxTrend = Math.max(...trend.map((t) => t.value), 1);
  const points = trend.map((t) => t.label).join();
  useLayoutEffect(() => {
    box.current.scrollLeft = box.current.scrollWidth;
  }, [points]);
  return (
    <div className="mgr-kr-trend-scroll" ref={box} data-testid="kr-trend-chart">
      <div className="mgr-kr-trend-bars">
        {trend.map((point) => (
          <div className="mgr-kr-trend-col" key={point.label}>
            <span className="mgr-kr-trend-value">{point.value}%</span>
            <div className="mgr-kr-trend-bar" style={{ height: `${Math.max((point.value / maxTrend) * 76, 8)}px` }} />
            <span className="mgr-kr-trend-date">{point.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function KrDrilldown({
  data,
  selectedObjectiveId,
  onSelectObjective,
  selectedKrId,
  onSelectKr,
  selectedMemberId,
  onSelectMember,
  onRetryDetail,
  labels,
  /** 멤버 카드를 누르면 기여 상세 선택과 함께 부른다 — 팀원 상세 창을 연다(기획 §7-4). */
  onMemberOpen,
  /** KR 이 없을 때 문구 아래에 둘 버튼(기획 §10-2 «OKR 설정 링크» · pivit-work PW-4079). 안 넘기면 문구만. */
  emptyAction,
}) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const objectives = data.objectives ?? [];
  const [innerObjectiveId, setInnerObjectiveId] = useState(objectives[0]?.id);
  // 다시 불러와 목록이 바뀌면 접는다 — 4개 이하로 줄면 [접기]가 없어 펼친 채 갇힌다.
  const objectiveListKey = objectives.map((o) => o.id).join();
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [openedListKey, setOpenedListKey] = useState(objectiveListKey);
  if (openedListKey !== objectiveListKey) {
    setOpenedListKey(objectiveListKey);
    setObjectivesOpen(false);
  }
  const [innerKrId, setInnerKrId] = useState(data.krs[0]?.id);
  const [innerMemberId, setInnerMemberId] = useState(data.members[0]?.id);

  const objectiveId = selectedObjectiveId !== undefined ? selectedObjectiveId : innerObjectiveId;
  const krId = selectedKrId !== undefined ? selectedKrId : innerKrId;
  const memberId = selectedMemberId !== undefined ? selectedMemberId : innerMemberId;

  // 재클릭 no-op — KR·멤버와 같은 규칙. Objective 전환은 KR 목록을 통째로 바꾸므로
  // 소비자가 KR 선택을 초기화한다(§7-1-A · EC-KR-15).
  const selectObjective = (id) => {
    if (id === objectiveId) return;
    if (selectedObjectiveId === undefined) setInnerObjectiveId(id);
    onSelectObjective?.(id);
  };

  // 재클릭 no-op — 같은 id 면 콜백도 setState 도 하지 않아 재렌더·재조회가 없다 (§7-6).
  const selectKr = (id) => {
    if (id === krId) return;
    if (selectedKrId === undefined) setInnerKrId(id);
    onSelectKr?.(id);
  };
  const selectMember = (id) => {
    if (id === memberId) return;
    if (selectedMemberId === undefined) setInnerMemberId(id);
    onSelectMember?.(id);
  };

  if (data.krs.length === 0) {
    return (
      <div className="mgr-kr">
        <div className="mgr-kr-empty is-tab">
          <p>{l.krEmpty}</p>
          {emptyAction && <div style={{ marginTop: 'var(--spacing-xl)' }}>{emptyAction}</div>}
        </div>
      </div>
    );
  }

  const selectedKr = data.krs.find((kr) => kr.id === krId) ?? data.krs[0];
  const selectedMember = data.members.find((m) => m.id === memberId) ?? data.members[0];
  const detail = data.detail ?? {};
  const trend = detail.trend ?? [];

  const totalKrCount = objectives.reduce((sum, o) => sum + (o.krCount ?? 0), 0);
  const selectedObjective = objectives.find((o) => o.id === objectiveId) ?? objectives[0];
  // 접힌 줄은 4칸 고정 — 고른 칸이 앞 4칸 밖이면 앞 3칸 + 고른 칸이라 고른 것이 늘 보인다.
  const shownObjectives = objectivesOpen || objectives.length <= OBJECTIVE_ROW_LIMIT
    ? objectives
    : objectives.indexOf(selectedObjective) < OBJECTIVE_ROW_LIMIT
      ? objectives.slice(0, OBJECTIVE_ROW_LIMIT)
      : [...objectives.slice(0, OBJECTIVE_ROW_LIMIT - 1), selectedObjective];

  return (
    <div className="mgr-kr">
      {/* 팀 OKR — Objective 가 여럿이면 1단 칩 줄, 하나면 종전 제목 그대로 (§7-1-A) */}
      <div className="mgr-kr-okr">
        <p className="mgr-kr-okr-label">{l.objectiveLabel}</p>
        {objectives.length > 1 ? (
          <>
            <p className="mgr-kr-obj-summary" data-testid="kr-objective-summary">
              {l.objectiveSummary(objectives.length, totalKrCount)}
            </p>
            <div
              className={`mgr-kr-obj-track${objectivesOpen ? ' is-open' : ''}`}
              data-testid="kr-objective-track"
            >
              {shownObjectives.map((o) => (
                <button
                  type="button"
                  key={o.id}
                  className={`mgr-kr-card${o.id === selectedObjective?.id ? ' is-selected' : ''}`}
                  onClick={() => {
                    setObjectivesOpen(false);
                    selectObjective(o.id);
                  }}
                >
                  <span className="mgr-kr-card-head">
                    <span className="mgr-kr-card-id">{o.label ?? `O${objectives.indexOf(o) + 1}`}</span>
                    <span className="mgr-kr-card-percent">{o.percent}%</span>
                  </span>
                  <span className="mgr-kr-card-title-row">
                    <span className="mgr-kr-card-title">{o.title}</span>
                    {/* 「분류」를 드러내는 장치 — 빼면 KR 이 어디에 몇 개 있는지 안 보인다 */}
                    <span className="mgr-kr-status mgr-kr-obj-count">{l.krCountBadge(o.krCount ?? 0)}</span>
                  </span>
                </button>
              ))}
              {objectives.length > OBJECTIVE_ROW_LIMIT && (
                <Button
                  className="mgr-kr-obj-more"
                  aria-expanded={objectivesOpen}
                  onClick={(e) => {
                    const button = e.currentTarget;
                    setObjectivesOpen(!objectivesOpen);
                    // 줄 높이가 크게 바뀌어도 누른 버튼이 화면 밖으로 나가지 않게 — 다시 그린 뒤에 맞춘다.
                    requestAnimationFrame(() => button.scrollIntoView?.({ block: 'nearest' }));
                  }}
                >
                  {objectivesOpen
                    ? l.objectiveLess
                    : l.objectiveMore(objectives.length - shownObjectives.length)}
                </Button>
              )}
            </div>
            <p className="mgr-kr-okr-title mgr-kr-obj-current" data-testid="kr-objective-current">
              {selectedObjective?.title}
            </p>
          </>
        ) : (
          <p className="mgr-kr-okr-title">{data.objective}</p>
        )}
        <div className="mgr-kr-cards">
          {data.krs.map((kr) => (
            <div
              key={kr.id}
              className={`mgr-kr-card${kr.id === selectedKr.id ? ' is-selected' : ''}`}
              onClick={() => selectKr(kr.id)}
            >
              <div className="mgr-kr-card-head">
                {/* id 는 실서비스에서 uuid 라 배지에 그대로 쓰면 안 된다 — label 우선. */}
                <span className="mgr-kr-card-id">{kr.label ?? kr.id}</span>
                <span className="mgr-kr-card-percent">{kr.percent}%</span>
              </div>
              <div className="mgr-kr-card-title-row">
                <p className="mgr-kr-card-title">{kr.title}</p>
                <KrStatus status={kr.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Key Result 히어로 — 눈썹·제목 아래 두 단: 왼쪽 설명 + 진행 바, 오른쪽 달성도 추이 (시안 y=421) */}
      <div className="mgr-kr-hero">
        <p className="mgr-kr-eyebrow">
          {l.krEyebrow}
          <KrStatus status={selectedKr.status} />
        </p>
        <h2 className="mgr-kr-title">{selectedKr.title} ･ {selectedKr.percent}%</h2>
        <div className="mgr-kr-hero-cols">
          <div className="mgr-kr-hero-col">
            <p className="mgr-kr-subtitle">{detail.subtitle}</p>
            {/* 진행 바는 차트가 아니라 숫자 표현이라 로드 실패에도 계속 보인다 (§7-6 실패 처리) */}
            <div className="mgr-kr-progress">
              <div className="mgr-kr-progress-track">
                <div className="mgr-kr-progress-fill" style={{ width: `${selectedKr.percent}%` }} />
              </div>
              <div className="mgr-kr-progress-labels">
                <span>0%</span>
                <span>{l.goal}</span>
              </div>
            </div>
          </div>
          <div className="mgr-kr-hero-col">
            <p className="mgr-kr-trend-label">{l.trendLabel}</p>
            {detail.loading ? (
              <div className="mgr-kr-trend-bars" data-testid="kr-trend-skeleton">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div className="mgr-kr-trend-col" key={i}>
                    <Skeleton inline width={28} height={18} radius={4} />
                    <Skeleton height={40} radius={8} />
                    <Skeleton inline width={28} height={18} radius={4} />
                  </div>
                ))}
              </div>
            ) : detail.error ? (
              <div className="mgr-kr-trend-error" data-testid="kr-trend-error" role="alert">
                <span className="mgr-kr-trend-error-text">{l.chartError}</span>
                {onRetryDetail && (
                  <Button variant="secondary" size="sm" onClick={onRetryDetail}>
                    {l.retry}
                  </Button>
                )}
              </div>
            ) : (
              <KrTrendChart trend={trend} />
            )}
          </div>
        </div>
      </div>

      {/* 팀원별 기여 — 기여도 합계 StackBar 는 차트 라이브러리를 안 쓰는 정적 바라 항상 1개 */}
      <div className="mgr-kr-contrib-head">
        <p className="mgr-kr-section-title">{l.contribTitle(data.members.length)}</p>
        <p className="mgr-kr-contrib-caption">{l.contribCaption}</p>
        <div className="mgr-kr-stackbar">
          {data.contribution.map((seg) => (
            <div
              key={seg.name}
              className={`mgr-kr-seg is-${seg.color}`}
              style={{ width: `${seg.percent}%` }}
            >
              {seg.name} {seg.percent}%
            </div>
          ))}
        </div>
      </div>

      {data.members.length === 0 ? (
        <p className="mgr-kr-empty">{l.membersEmpty}</p>
      ) : (
        <div className="mgr-kr-body">
          <div className="mgr-kr-members">
            {data.members.map((member) => (
              <KrMemberCard
                key={member.id}
                member={member}
                selected={member.id === selectedMember?.id}
                onClick={() => { selectMember(member.id); onMemberOpen?.(member.id); }}
                labels={labels}
              />
            ))}
          </div>
          {selectedMember && <KrContributionDetail key={selectedMember.id} member={selectedMember} labels={l.detail} />}
        </div>
      )}
    </div>
  );
}
