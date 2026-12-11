import Avatar from '../shared/Avatar.jsx';

/**
 * OkrTeamMemberRail — 팀 OKR 왼쪽 구성원 목록(세로 한 줄씩 · Figma 17999:47536 · 2026-12-11).
 *
 * 맨 위 «전체»(조직 OKR) 아래로 구성원이 사진 16 + 이름으로 선다. 고른 줄은 흰 알약(세그먼트 컨트롤의 고른 칸과 같은 모양).
 * 종전 서브탭 아래 가로 «구성원» 줄(공용 Tabs)을 대신한다 — 값 약속은 그대로다(`OkrTeamCanvas` 의 `members`).
 *
 * label: 목록의 화면 읽기용 이름(종전 줄 앞 «구성원» 글자).
 * items: [{ value, label, avatar?, mine? }] — avatar 가 없으면 이름 글자 원. mine = 나(굵게).
 * value · onChange(value): 고른 구성원. 아무도 안 골랐으면 «전체» 가 고른 줄이다.
 * allLabel: 주면 맨 위에 «전체» 줄을 단다 — 누르면 onChange(allValue · 기본 ''). 안 주면 구성원만 선다.
 */
export default function OkrTeamMemberRail({ label, items, value, onChange, allLabel, allValue = '' }) {
  const current = value ?? allValue;
  return (
    <div className="okr-team-rail" role="group" aria-label={label} data-testid="okr-team-member-rail">
      {allLabel && (
        <button
          type="button"
          aria-pressed={current === allValue}
          className={`okr-team-rail-item${current === allValue ? ' is-active' : ''}`}
          onClick={() => onChange?.(allValue)}
        >
          <span className="okr-team-rail-name">{allLabel}</span>
        </button>
      )}
      {items.map((it) => (
        <button
          type="button"
          key={it.value}
          aria-pressed={current === it.value}
          className={`okr-team-rail-item${current === it.value ? ' is-active' : ''}${it.mine ? ' is-mine' : ''}`}
          onClick={() => onChange?.(it.value)}
        >
          <Avatar name={typeof it.label === 'string' ? it.label : undefined} photo={it.avatar} size={16} />
          <span className="okr-team-rail-name">{it.label}</span>
        </button>
      ))}
    </div>
  );
}
