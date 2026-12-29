import { useMemo } from 'react';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import Button from '../shared/Button.jsx';
import WordTip from '../shared/WordTip.jsx';
import { AlertIcon } from './evalIcons.jsx';
import { ArrowRightGlyph } from '../shared/lineIcons.jsx';
import EvalBoldText from './EvalBoldText.jsx';
import EvalTeamCommitteeAvatar from './EvalTeamCommitteeAvatar.jsx';
import EvalTeamCommitteeSubjectDetail from './EvalTeamCommitteeSubjectDetail.jsx';
import { gradeTextTone } from './teamCalibrationGradeTone.js';

/**
 * EvalTeamCommitteeCanvas — 매니저 「팀 평가 관리 › 캘리브레이션 위원회」 탭 (조회 전용).
 *
 * 원본: design-agent `screens/eval/team-committee.html` (PLAN §3-C · leader 정책 §3.1 · §7 · §7.3).
 * 내가 초대된 위원회를 위 판의 줄로 고르고, 아래 판에서 그 위원회의 등급 분포와 대상자(왼쪽 목록 | 오른쪽 한 사람 상세)를
 * 읽는다. 등급 조정·확정은 위원장이 캘리브레이션 워크스페이스에서 한다 — 이 화면은 [워크스페이스에서 조정 →]으로 보낸다.
 *
 * 순수 컴포넌트: 값은 모두 props. 위원회·대상자 선택도 호출부가 들고(`selectedCommitteeId` · `selectedSubjectId`)
 * `onSelectCommittee` · `onSelectSubject` 로 바꾼다.
 */

const DEFAULT_LABELS = {
  listTitle: '내게 할당된 캘리브레이션 위원회',
  activeCount: '진행 중 {n}',
  // `**굵게**` 는 굵은 글자
  listGuide:
    '내가 **초대된 위원회의 대상 상세**만 이 화면에서 바로 표시됩니다(별도 워크스페이스 이동 없음). **위원장**은 등급을 조정·확정할 수 있고, **위원(일반 매니저)**은 **조회만** 가능합니다.',
  roleMember: '위원',
  roleChair: '위원장',
  accessMember: '조회 전용',
  accessChair: '워크스페이스 조정 권한',
  done: '완료',
  empty: '초대된 캘리브레이션 위원회가 없습니다.',
  myRole: '내 역할 {role}',
  readOnlyTab: '이 탭은 조회 전용',
  openWorkspace: '캘리브레이션 워크스페이스에서 조정',
  distTitle: '대상자 등급 분포',
  distCount: '{n}명',
  distRatio: '현재 {ratio}% · 가이드 {guide}%',
  subjectsTitle: '캘리브레이션 대상자 (위원회 조정안)',
  first: '1차',
  committeeAdjusted: '위원회 조정',
  adjustedSub: '조정됨 · 1차 {grade}',
  kept: '유지',
  trend: '최근 {n}회 추이',
  verdictTitle: '위원회 확정 등급',
  verdictSub: '조회 전용 · 조정은 캘리브레이션 워크스페이스',
  changedFrom: '1차({grade}) 대비 변경됨',
  adjustedBy: '조정자 {name}',
  scaleNote: '{n}단계 등급 체계 · 1차 {grade}',
  historyTitle: '이번 성과평가 캘리브레이션 히스토리',
  opinionTitle: '위원회 조정안에 대한 의견',
  opinionSub: '조회 전용 · 입력은 캘리브레이션 워크스페이스',
  opinionEmpty: '등록된 의견이 없습니다.',
  evidenceTitle: '평가 상세',
  okrRate: 'OKR 달성률',
  okrPrivate: '비공개',
  noteTitle: '매니저가 캘리브레이션 위원회에 전달한 내용',
  noteTag: 'CONFIDENTIAL',
  noteSub: '피평가자 비공개',
  noteAuthor: '작성: {name} · 하향 리뷰 작성 시 위원회 전용으로 남긴 의견',
  noteComment: '위원회 전용 코멘트',
  notePromotion: '승진 고려',
  noteCompensation: '보상 조정',
  detailFoot:
    '조회 전용 뷰입니다. 등급 조정·의견 입력·확정은 **캘리브레이션 워크스페이스**에서 **위원장**만 수행합니다.',
  detailWorkspace: '워크스페이스에서 조정',
  autoChair: '위원장으로 자동 지정되었습니다',
  calibOff: '이 사이클은 캘리브레이션을 사용하지 않습니다. 위원회가 구성되지 않습니다.',
  calibOffInvited: '이 사이클은 캘리브레이션 단계를 사용하지 않습니다. 받으신 세션 초대는 그 전에 발송된 것입니다.',
  listError: '위원회 목록을 불러오지 못했습니다',
  retry: '다시 시도',
};

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}
function mergeLabels(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (isObj(provided[k])) out[k] = mergeLabels(base[k] || {}, provided[k]);
    else if (provided[k] !== undefined) out[k] = provided[k];
  }
  return out;
}
function fmt(tpl, vars) {
  return String(tpl).replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : `{${k}}`));
}
export default function EvalTeamCommitteeCanvas({
  /** 위원회 목록 불러오기 — 'ready' | 'error'(목록 실패: 안내 한 장 + [다시 시도]) */
  state = 'ready',
  /** 고른 위원회 상세 불러오기 — 'ready' | 'loading' | 'error' */
  detailState = 'ready',
  /** 사이클이 캘리브레이션을 쓰는가. 끄면 안내 한 장 — `invitedWhileOff` 면 «받은 초대는 그 전에 발송» 문구 */
  calibrationEnabled = true,
  invitedWhileOff = false,
  /** 위원회 줄 — { id, name, meta('개최 … · 대상자 N명'), role: 'member' | 'chair', done } */
  committees = [],
  selectedCommitteeId,
  onSelectCommittee,
  /** 위원장 자동 지정 안내(PW-2739 — 조직장 자동 위원장) */
  autoChair = false,
  /**
   * 고른 위원회 상세 — { title, description, distribution: [{ label, count, ratio, guide, over }],
   * insight: { lead, rest } }. 등급 분포 칸이 비면 그리지 않는다.
   */
  committee = null,
  /** 등급 순서(위가 높다) — { gradeKey, label }. 색 글자 톤과 «N단계» 를 정한다 */
  grades = [],
  /**
   * 대상자 — { id, name, job, avatar, firstGradeKey, finalGradeKey, adjustedBy, trend: [gradeKey|null],
   * history: [{ who, role, fromKey, toKey, note }], opinions: [{ who, text }], okr: { rate, krs: [{ title, rate }] },
   * answers: [{ label, text }], scores: [{ label, value }],
   * note: { author, comment, promotion: { value, text }, compensation: { value, text } },
   * profile: [{ label, value }], summary: [{ label, text }] }
   */
  subjects = [],
  selectedSubjectId,
  onSelectSubject,
  /** OKR 를 위원에게 공개하지 않는 사이클 — 달성률 자리에 «비공개» */
  okrPrivate = false,
  /** [캘리브레이션 워크스페이스에서 조정 →] — 고른 위원회에서 내 역할이 위원장일 때만 그린다 */
  onOpenWorkspace,
  onRetry,
  onRetryDetail,
  /**
   * 다른 화면의 탭 안에 넣을 때(앱 «팀 평가 관리» 탭 판) — 뿌리에 화면 틀 `.evc-root`(고정 위치 · 자체 스크롤)를 두지 않는다.
   * 감싸는 화면이 이미 `.evc-root` 라, 두 겹이면 이 판이 탭 줄 위로 떠 덮는다(PW-3759). 판 · 줄 모양은 그대로다.
   */
  embedded = false,
  labels: providedLabels,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const rootClass = embedded ? 'evtcx-root' : 'evc-root evtcx-root';
  const labelOf = (key) => grades.find((g) => g.gradeKey === key)?.label ?? '-';
  const tone = (key) => gradeTextTone(key, grades);
  const flow = (from, to, size = 'evtcx-xs', withFirst = true) => (
    <span className="evtcx-flow">
      {withFirst && <span className="evtcx-dim evtcx-xs">{L.first}</span>}
      <span className={`evtcx-status ${size} ${tone(from)}`}>{labelOf(from)}</span>
      <ArrowRightGlyph size={14} />
      <span className={`evtcx-status ${size} ${tone(to)}`}>{labelOf(to)}</span>
    </span>
  );

  if (!calibrationEnabled) {
    return (
      <div className={rootClass}>
        <EvalPageEmpty fill data-testid="evtcm-calib-off" title={invitedWhileOff ? L.calibOffInvited : L.calibOff} />
      </div>
    );
  }
  if (state === 'error') {
    return (
      <div className={rootClass}>
        <div className="evtcx-empty" data-testid="evtcm-list-error">
          <p className="evtcx-empty-title">{L.listError}</p>
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {L.retry}
            </Button>
          )}
        </div>
      </div>
    );
  }

  const selected = committees.find((c) => c.id === selectedCommitteeId) || committees[0] || null;
  const isChair = selected?.role === 'chair';
  const activeN = committees.filter((c) => !c.done).length;
  const subject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0] || null;

  return (
    <div className={rootClass}>
      {autoChair && (
        <p className="evtcx-notice" data-testid="evtcm-auto-chair">
          <AlertIcon size={20} />
          {L.autoChair}
        </p>
      )}

      {/* 내 위원회 — 줄 목록(고르면 아래 판이 바뀐다). 안내는 제목 아래 한 줄 */}
      <section className="evtcx-panel" data-testid="evtcm-committees">
        <div className="evtcx-head">
          <h2 className="evtcx-title">
            {L.listTitle}
            <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />
          </h2>
          {activeN > 0 && (
            <span className="evtcx-status evtcx-sm is-progress">{fmt(L.activeCount, { n: activeN })}</span>
          )}
        </div>
        <p className="evtcx-body">
          <EvalBoldText text={L.listGuide} />
        </p>
        {committees.length === 0 && (
          <EvalPageEmpty data-testid="evtcm-empty" title={L.empty} />
        )}
        {/* 위원회가 하나면 고를 것이 없어 줄을 두지 않는다(시안 single) */}
        {committees.length > 1 && (
          <div className="evtcx-rows">
            {committees.map((c) => {
              const on = c.id === selected?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`evtcx-row${on ? ' is-selected' : ''}${c.done ? ' evtcm-row-done' : ''}`}
                  aria-current={on ? 'true' : undefined}
                  onClick={() => onSelectCommittee?.(c.id)}
                  data-testid="evtcm-committee-row">
                  <span className="evtcx-row-main">
                    <span className="evtcx-row-title">{c.name}</span>
                    {c.meta && <span className="evtcx-row-sub">{c.meta}</span>}
                  </span>
                  <span className="evtcx-row-end">
                    {c.done && <span className="evtcx-status evtcx-xs is-success">{L.done}</span>}
                    <span className="evtcx-dim evtcx-xs">{c.role === 'chair' && !c.done ? L.accessChair : L.accessMember}</span>
                    <span className={`evtcx-status evtcx-sm evtcm-role${c.role === 'chair' ? ' is-progress' : ''}`}>
                      {c.role === 'chair' ? L.roleChair : L.roleMember}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 고른 위원회 — 머리(이름·내 역할) → 분포 띠 → 대상자 목록 | 한 사람 상세 */}
      {selected && (
        <section className="evtcx-panel" data-testid="evtcm-detail">
          <div className="evtcx-head">
            <h2 className="evtcx-title">{committee?.title || selected.name}</h2>
            <span className="evtcm-head-marks">
              <span className={`evtcx-status evtcx-sm${isChair ? ' is-progress' : ''}`}>
                {fmt(L.myRole, { role: isChair ? L.roleChair : L.roleMember })}
              </span>
              <span className="evtcx-dim evtcx-xs">{L.readOnlyTab}</span>
            </span>
            {isChair && onOpenWorkspace && (
              <div className="evtcx-tools">
                <Button variant="primary" onClick={onOpenWorkspace} data-testid="evtcm-workspace">
                  {L.openWorkspace}
                </Button>
              </div>
            )}
          </div>
          {committee?.description && <p className="evtcx-body">{committee.description}</p>}

          {detailState === 'loading' ? (
            <div className="evtcx-skeleton" aria-hidden="true">
              <span className="is-short" />
              <span />
            </div>
          ) : (
            committee?.distribution?.length > 0 && (
              <div className="evtcm-dist" data-testid="evtcm-distribution">
                <h3 className="evtcm-block-title">{L.distTitle}</h3>
                <div className="evtcm-strip">
                  {committee.distribution.map((d) => (
                    <div key={d.label} className="evtcm-strip-item">
                      <span className="evtcx-dim evtcx-xs">{d.label}</span>
                      <span className="evtcm-strip-value">{fmt(L.distCount, { n: d.count })}</span>
                      <span className={d.over ? 'evtcx-status evtcx-xs is-warning' : 'evtcx-dim evtcx-xs'}>
                        {fmt(L.distRatio, { ratio: d.ratio, guide: d.guide })}
                      </span>
                    </div>
                  ))}
                </div>
                {committee.insight && (
                  <p className="evtcm-insight">
                    {committee.insight.lead && <strong>{committee.insight.lead}</strong>} {committee.insight.rest}
                  </p>
                )}
              </div>
            )
          )}

          <div className="evtcm-split" data-testid="evtcm-subjects">
            {detailState === 'ready' ? (
              <div>
                <h3 className="evtcx-subhead">{L.subjectsTitle}</h3>
                <div className="evtcx-rows">
                  {subjects.map((s) => {
                    const on = s.id === subject?.id;
                    const changed = s.firstGradeKey !== s.finalGradeKey;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`evtcx-row${on ? ' is-selected' : ''}`}
                        aria-current={on ? 'true' : undefined}
                        onClick={() => onSelectSubject?.(s.id)}
                        data-testid="evtcm-subject-row">
                        <EvalTeamCommitteeAvatar name={s.name} photo={s.avatar} />
                        <span className="evtcx-row-main">
                          <span className="evtcx-row-title">{s.name}</span>
                          <span className="evtcx-row-sub">{s.job}</span>
                        </span>
                        <span className="evtcm-pick-pair">
                          {flow(s.firstGradeKey, s.finalGradeKey, '')}
                          <span className="evtcx-xs evtcx-dim">
                            {changed ? (
                              <>
                                <span className="evtcx-status is-warning">{L.committeeAdjusted}</span>{' '}
                                {fmt(L.adjustedSub, { grade: labelOf(s.firstGradeKey) })}
                              </>
                            ) : (
                              <span className="evtcx-status is-success">{L.kept}</span>
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="evtcx-skeleton" aria-hidden="true">
                <span className="is-short" />
                <span className="is-short" />
                <span className="is-short" />
              </div>
            )}

            {detailState === 'loading' && (
              <div className="evtcx-skeleton" aria-hidden="true">
                <span className="is-short" />
                <span />
                <span />
              </div>
            )}
            {detailState === 'error' && (
              <div className="evtcm-detail">
                <div className="evtcx-empty" data-testid="evtcm-detail-error">
                  {onRetryDetail && (
                    <Button variant="secondary" size="sm" onClick={onRetryDetail}>
                      {L.retry}
                    </Button>
                  )}
                </div>
              </div>
            )}
            {detailState === 'ready' && subject && (
              <EvalTeamCommitteeSubjectDetail s={subject} L={L} grades={grades} labelOf={labelOf} tone={tone} flow={flow}
                okrPrivate={okrPrivate} onOpenWorkspace={isChair ? onOpenWorkspace : undefined} />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
