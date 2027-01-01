import Icon from '../shared/Icon.jsx';
import ProgressiveItems from '../shared/ProgressiveItems.jsx';

/**
 * TeamSnippetSidebar — 팀 스니핏 탭 좌측 컬럼.
 * Figma 17027:26133.
 *
 * - 팀원 리스트: 회색 컨테이너(패딩 4) 안 행(패딩 16, 아바타 32).
 *   경고 ▲(빨강)·제출 ✓(초록) 아이콘, 선택 행은 흰 배경+그림자.
 * - 이번 주 헬스: 흰 배경 + 테두리 카드 — 12px 사각 도트 5칸
 *   (초록 8+/주황 6~7/빨강 ~5, 빈 칸은 테두리만) + 하단 범례.
 * - AI 팀 요약: purple-100 카드, 보라 본문. `aiSummary` 를 안 넘기면(빈 글 포함) 카드째 그리지 않는다 —
 *   요약을 아직 만들지 않는 소비자가 «만들어 드릴 예정» 같은 고정 문구로 자리를 채우지 않게(pivit-work PW-1262).
 *
 * 팀원(`members`·`weekHealth` 행)에 `id` 를 주면 **선택을 id 로 주고받는다** —
 * `selectedMember`·`onSelectMember` 의 값이 id 가 된다. 이름은 유일하지 않아서
 * (동명이인, 퇴사자를 한 이름으로 가린 경우) 이름으로 고르면 뒷사람을 고를 수 없다
 * (pivit-work PW-1373). `id` 가 없으면 지금처럼 이름이 그 값이다.
 *
 * 팀원 줄 오른쪽(안 쓴 사람): `statusNote` 가 있으면 그 글(«—»·«휴가»), 없고 `missing` 이 참이면 회색 점 «미제출»
 * (`missingLabel` 이 말풍선·화면 읽기 이름). 못 불러온 사람처럼 모르는 줄은 `missing` 을 안 넘겨 비워 둔다 (pivit-work PW-3318).
 *
 * 수천 명이면 두 목록을 나눠 그린다(ProgressiveItems) — 다 그려진 모습은 같고, 그동안 옆 카드와 클릭이 막히지 않는다 (pivit-work PW-4079).
 *
 * labels: { all, weekHealth, aiSummary } — 안 넘기면 한국어 기본값 (pivit-work PW-3926).
 */
const DEFAULT_LABELS = { all: '전체', weekHealth: '이번 주 헬스', aiSummary: 'AI 팀 요약' };

const memberKey = (member) => member.id ?? member.name;

export default function TeamSnippetSidebar({ members, weekHealth, aiSummary, selectedMember, onSelectMember, icons, baseUrl = '', missingLabel = '미제출', labels }) {
  const l = { ...DEFAULT_LABELS, ...labels };
  return (
    <div className="mgr-ts-side">
      <div className="mgr-ts-roster">
        <div
          className={`mgr-ts-roster-row is-all${selectedMember == null ? ' is-selected' : ''}`}
          onClick={() => onSelectMember(null)}
        >
          <span className="mgr-ts-roster-name">{l.all}</span>
        </div>
        <ProgressiveItems step={1500} items={members} render={(member) => (
          <div
            key={memberKey(member)}
            className={`mgr-ts-roster-row${selectedMember === memberKey(member) ? ' is-selected' : ''}`}
            onClick={() => onSelectMember(selectedMember === memberKey(member) ? null : memberKey(member))}
          >
            <img loading="lazy" src={member.avatar} alt={member.name} draggable={false} />
            <span className="mgr-ts-roster-name">{member.name}</span>
            <span className="mgr-ts-roster-status">
              {member.flagged && (
                <Icon src={icons.alertTriangle} size={16} color="var(--utility-error-500)" baseUrl={baseUrl} />
              )}
              {member.submitted && (
                <Icon src={icons.check} size={16} color="var(--fg-success-secondary)" baseUrl={baseUrl} />
              )}
              {/* 안 쓴 사람의 까닭 — 토·일요일 «—» · 평일 종일 휴가 «휴가» (manager-view §3-3 W3 · PW-2296) */}
              {!member.submitted && member.statusNote && (
                <span className="mgr-ts-note">{member.statusNote}</span>
              )}
              {/* 평일에 쓸 날인데 안 쓴 사람 — 회색 점 «미제출» (manager-view §3-3 평일 행 · EC-71 · pivit-work PW-3318).
                  점은 같은 상자 «이번 주 헬스» 범례 점(.mgr-ts-dot 8px)을 ✓ 와 같은 16px 칸 가운데에 둔다 */}
              {!member.submitted && !member.statusNote && member.missing && (
                <span className="mgr-ts-missing" role="img" aria-label={missingLabel} title={missingLabel}>
                  <i className="mgr-ts-dot is-missing" />
                </span>
              )}
            </span>
          </div>
        )} />
      </div>

      <div className="mgr-ts-health">
        <div className="mgr-ts-health-head">{l.weekHealth}</div>
        <ProgressiveItems step={1500} items={weekHealth} render={(row) => (
          <div className="mgr-ts-health-row" key={memberKey(row)}>
            <img loading="lazy" src={row.avatar} alt={row.name} draggable={false} />
            <span className="mgr-ts-health-name">{row.name}</span>
            <span className="mgr-ts-dots">
              {row.dots.map((dot, i) => <i key={i} className={`mgr-ts-dot is-${dot}`} />)}
            </span>
          </div>
        )} />
        <div className="mgr-ts-health-divider" />
        <div className="mgr-ts-health-legend">
          <span><i className="mgr-ts-dot is-good" /> 8+</span>
          <span><i className="mgr-ts-dot is-warn" /> 6~7</span>
          <span><i className="mgr-ts-dot is-bad" /> ~5</span>
        </div>
      </div>

      {aiSummary && (
        <div className="mgr-ts-ai">
          <p className="mgr-ts-ai-label">
            <Icon src={icons.aiChat} size={12} color="var(--utility-purple-500)" baseUrl={baseUrl} />
            <span>{l.aiSummary}</span>
          </p>
          <p className="mgr-ts-ai-text">{aiSummary}</p>
        </div>
      )}
    </div>
  );
}
