import Button from '../shared/Button.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import '../../mobile-layout.css';
import '../../leave.css';

/**
 * 휴가 휴대폰 배치 부품(pivit-work PW-3465 · 휴가 모바일 정책서 §2-A · §2-B). 디자이너 원본이 없어 같은 화면 데스크톱
 * 디자이너 모양을 그대로 옮겨 썼다(design-review) — 카드 면 `.leave-card` · 칸 이름 `.manager-stat-label` ·
 * 큰 숫자 `.manager-stat-value` · 브랜드 칸 `.leave-tile.is-brand` 색.
 */

/**
 * «사용 가능» 한 칸을 크게 + 아래 한 줄(잔여 · 사용 예정 · 소멸일).
 * `onClick` — 카드를 누를 수 있다(pivit-work PW-3191 · 연차로 휴가 신청). 안에 안내 문단이 들어올 수 있어 `<button>` 대신
 * 누르는 역할(role="button" · Enter · Space)을 단다 — 읽히는 이름은 카드 안 글(숫자 · 안내를 가리지 않게 aria-label 은 두지 않는다).
 */
export function LeaveMobileHero({ label, value, line, onClick, testId, children }) {
  const press = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        onClick,
        onKeyDown: (e) => {
          if (isEnterKey(e) || e.key === ' ') {
            e.preventDefault();
            onClick(e);
          }
        },
      }
    : {};
  return (
    <div className={`leave-card lv-m-hero${onClick ? ' is-openable' : ''}`} data-testid={testId} {...press}>
      <span className="manager-stat-label">{label}</span>
      <span className="manager-stat-value lv-m-hero-value" data-testid={testId ? `${testId}-value` : undefined}>{value}</span>
      {line && <span className="lv-m-line" data-testid={testId ? `${testId}-line` : undefined}>{line}</span>}
      {children}
    </div>
  );
}

/**
 * 목록 카드 한 장 — 첫 줄 굵게(기간) · 둘째 줄 회색(라벨 · 차감) · 오른쪽 상태 딱지 · 앞 칸(아바타).
 * `pending` 이면 점선 테두리(휴가 캘린더 «결재 중» — 정책서 §2-B). `below` 는 카드 안 아래 줄(링크 등).
 * `wrap` 이면 제목 · 둘째 줄을 «…»로 자르지 않고 넘칠 때만 줄을 바꾼다 — 휴대폰 휴가 카드(휴가 모바일 E4 v1.8 · pivit-work PW-3926). 근태 · 근무지 카드는 한 줄 말줄임 그대로.
 */
export function LeaveMobileItem({ title, sub, aside, leading, pending = false, wrap = false, onClick, below, testId }) {
  const cls = `leave-card lv-m-item${pending ? ' is-pending' : ''}${wrap ? ' is-wrap' : ''}${onClick ? ' is-openable' : ''}`;
  const body = (
    <>
      {leading && <span className="lv-m-item-lead">{leading}</span>}
      <span className="lv-m-item-main">
        <span className="lv-m-item-title">{title}</span>
        {sub && <span className="lv-m-line">{sub}</span>}
      </span>
      {aside && <span className="lv-m-item-aside">{aside}</span>}
    </>
  );
  return (
    <div className={cls} data-testid={testId}>
      {onClick ? (
        <Button className="lv-m-item-row" onClick={onClick} data-testid={testId ? `${testId}-open` : undefined}>
          {body}
        </Button>
      ) : (
        <div className="lv-m-item-row">{body}</div>
      )}
      {below && <div className="lv-m-item-below">{below}</div>}
    </div>
  );
}

/**
 * 휴가 카드 둘째 줄을 «글 + 늘 보이는 값»으로 — 긴 라벨은 말줄임, `LeaveMobileItem wrap` 이면 줄을 바꾼다(E4 v1.8 · pivit-work PW-3926). 일수 · D-N 은 자르지 않는다(PW-3465).
 * @param {import('react').ReactNode} clip  라벨(넘치면 «…» · wrap 카드면 줄 바꿈)
 * @param {import('react').ReactNode} keep  값(앞 « · » 포함 · 늘 다 보임)
 */
export function LeaveMobileSplit({ clip, keep }) {
  return (
    <span className="lv-m-split">
      <span className="lv-m-split-clip">{clip}</span>
      <span className="lv-m-split-keep">{keep}</span>
    </span>
  );
}
