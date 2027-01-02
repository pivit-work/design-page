import { Fragment, useLayoutEffect, useRef } from 'react';
import Tabs from '../shared/Tabs.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';

/**
 * EvalShellNav — 평가 화면 공통 서브 내비게이션.
 *
 * 기획서 `G. 성과평과 & feedback/eval-app.jsx` 의 `EvalSubNav` 를 옮긴 것이다.
 * 3뎁스 구조: **도메인(정기 평가 / 수시 피드백) → 섹션 → 화면**.
 *
 * 모양은 여러 화면이 같이 쓰는 조각을 따른다 (PW-832 · 2026-09-22 커트 결정 (나)):
 *   - 1행: 도메인 — OKR·조직도 맨 위와 같은 큰 제목 탭(`org_chart.css` 의 `.tab-nav`).
 *     그 스타일시트는 소비측이 함께 불러야 한다(OKR 화면과 같은 방식).
 *   - 2행: 선택 도메인의 화면들 — 섹션마다 공용 `SegmentedControl` 통 하나(매니저 › 팀 스니핏
 *     「오늘 / 이번 주 / 전체」 「레드 플래그」와 같은 모양 · PW-1653). 고른 화면만 흰 알약으로 뜨고,
 *     통 사이 틈이 섹션을 가른다. 섹션 이름은 화면에 쓰지 않는다. 도메인 설명은 줄 오른쪽에 둔다.
 *     밑줄 탭 한 줄(PW-832)이던 동안 관리자의 탭 아홉 개가 한 줄에 붙어 고른 탭이 안 보였다.
 *     묶음 사이는 세로선으로 가른다(PW-2684 · 11-10 커트가 고른 시안 eval-look-2026-11-08).
 *     묶음이 둘이면 통 사이에 세로선, 셋 이상(관리자 아홉 칸)이면 옅은 판 하나 안에 세로선으로
 *     이어 붙이고 도메인 설명은 줄이 모자라 1행 큰 제목 탭 옆으로 옮긴다.
 *
 * 시안의 '역할 전환기'는 데모용(`TODO(auth)`)이라 옮기지 않았다 — 실제 앱은
 * 로그인 사용자의 역할로 항목을 필터해서 넘긴다.
 *
 * 순수 컴포넌트: 라우팅을 모른다. 항목 구성·활성 판정·이동은 모두 호출측 몫이다.
 *
 * @param {object}   props
 * @param {string}   props.title            내비의 이름표(aria-label). 화면에는 쓰지 않는다 — OKR 도 맨 위 줄에 따로 제목이 없다
 * @param {Array}    props.domains          [{ id, label, desc }]
 * @param {string}   props.activeDomain     활성 도메인 id
 * @param {Function} props.onDomainChange   (domainId) => void
 * @param {Array}    props.sections         활성 도메인의 섹션 [{ id, label, items: [{ id, label, disabled?, title? }] }] — 섹션 하나가 통 하나.
 *                                          disabled 인 칸은 회색으로 서고 눌리지 않는다. 왜 못 누르는지는 title 로 준다(말풍선 · pivit-work PW-3973)
 * @param {string}   props.activeItemId     활성 화면 id (부모 탭 하이라이트는 호출측이 부모 id 를 넘겨 처리)
 * @param {Function} props.onSelect         (itemId) => void
 * 🔴 [2026-12-09 · 디자이너 시안 Figma PDS 17023:19477] 「안의 탭」(subItems)은 3행이 아니라 **2행 세그먼트 통 오른쪽에 같은 줄로** 선다
 *   (통과 탭 사이 16, 탭의 밑줄은 탭에서 줄 오른쪽 끝까지). 그래서 탭이 있어도 내비 높이가 늘지 않는다.
 *   큰 제목 아래 사람 줄(`who`)을 주면 1행과 2행 사이에 한 줄이 더 선다(이름 ∙ 부서 ∙ 직함 + 역할 딱지).
 *
 * @param {object}   [props.who]            큰 제목 아래 사람 줄 { name, dept, title?, roleLabel? }. 없으면 줄이 없다
 * @param {Array}    [props.subItems]       활성 화면 «안»의 탭 [{ id, label }] — 2행 세그먼트 통 오른쪽. 비우면 없다.
 *                                          조직장·관리자의 「내 평가 홈」 한 칸 안에서 셀프 리뷰·동료 리뷰·
 *                                          내 리포트 등을 오가는 줄이다(기획 eval-app.jsx `MEMBER_TABS` ·
 *                                          `me_mgr`/`me_admin` 「내부 탭바 유지」 · PW-1160).
 *                                          줄이 서면 셸의 `--evnav-h` 가 그만큼 늘어 캔버스가 아래로 내려간다
 * @param {string}   [props.activeSubItemId] 3행의 활성 탭 id — 없으면 아무 탭도 켜지 않는다
 * @param {Function} [props.onSubSelect]    (subItemId) => void
 * @param {boolean}  [props.allowReselect]  이미 켜진 도메인·화면을 다시 눌러도 onDomainChange·onSelect 를 부른다. 기본은 부르지 않는다.
 *                                          켜진 메뉴 아래에 그 메뉴의 평소 화면이 아닌 것(취소된 평가 안내)이 떠 있을 때 켠다(pivit-work PW-3995)
 * @param {React.ReactNode} [props.domainsHelp] 1행 마지막 탭 바로 뒤 «?» 도움말 — 페이지 제목이 없는 화면의
 *                                          튜토리얼 버튼(앱이 그려 넘긴다 · pivit-work PW-2430). 간격은 탭 사이(20) +
 *                                          «?» 자체 여백 6. 없으면 지금 그대로
 */
export default function EvalShellNav({
  title = '평가',
  domains = [],
  activeDomain,
  onDomainChange,
  sections = [],
  activeItemId,
  onSelect,
  subItems = [],
  activeSubItemId,
  onSubSelect,
  allowReselect = false,
  domainsHelp = null,
  who = null,
}) {
  const desc = domains.find((d) => d.id === activeDomain)?.desc || '';
  const groups = sections
    .map((sec, si) => ({
      id: sec.id || sec.label || String(si),
      label: sec.label,
      items: (sec.items || []).map((item) => ({
        value: item.id,
        label: item.label,
        testId: `evnav-item-${item.id}`,
        disabled: item.disabled,
        title: item.title,
      })),
    }))
    .filter((g) => g.items.length > 0);
  const subTabs = subItems.map((item) => ({
    value: item.id,
    label: item.label,
    testId: `evnav-subitem-${item.id}`,
  }));
  // 내비 높이를 재서 셸(부모)의 --evnav-h 로 넣는다 — 탭 줄이 다음 줄로 내려가면(.evnav-views 줄바꿈)
  // 고정값(95 · 133)으로는 본문이 내비 밑에 깔린다. 부모가 셸이 아니면(다른 자리에 단독으로 쓸 때) 건드리지 않는다
  const navRef = useRef(null);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const shell = nav?.parentElement;
    if (!nav || !shell?.classList.contains('evnav-shell') || typeof ResizeObserver === 'undefined') return undefined;
    const sync = () => shell.style.setProperty('--evnav-h', `${Math.round(nav.getBoundingClientRect().height)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(nav);
    return () => {
      ro.disconnect();
      shell.style.removeProperty('--evnav-h');
    };
  }, []);
  if (domains.length === 0) return null;
  // 묶음이 둘 이상이면 판 하나로 잇는다 — 통 셋 + 틈이 2행 폭을 넘겨 설명 글이 접혔다(PW-2684).
  // 둘일 때도 잇는다: design-agent 시안(screens/eval/eval-nav.js · 2026-12-09)은 「내 평가 홈 | 팀 평가 관리」를
  // 세로선 하나로 가른 한 판에 둔다
  const joined = groups.length >= 2;

  return (
    <nav ref={navRef} className="evnav-nav" aria-label={title}>
      <div className="tab-nav evnav-domains" role="tablist" aria-label={title}>
        {domains.map((d) => {
          const on = d.id === activeDomain;
          return (
            <Tooltip key={d.id} content={d.desc || undefined}>
            <button
              type="button"
              role="tab"
              aria-selected={on}
              aria-current={on ? 'true' : undefined}
              className={on ? 'tab-active' : 'tab-inactive'}
              onClick={() => (allowReselect || !on) && onDomainChange?.(d.id)}
              data-testid={`evnav-domain-${d.id}`}
            >
              {d.label}
            </button>
            </Tooltip>
          );
        })}
        {domainsHelp}
        {joined && desc && <span className="evnav-desc is-inline">{desc}</span>}
      </div>

      {who && (
        <div className="header-subtitle evnav-who" data-testid="evnav-who">
          <b>{who.name}</b>
          {who.dept && (
            <>
              <span className="dot">∙</span>
              <b>{who.dept}</b>
            </>
          )}
          {who.title && (
            <>
              <span className="dot">∙</span>
              <span className="brand-count">{who.title}</span>
            </>
          )}
          {/* Figma «Badge» 회색 알약(gray-50 · 테두리 gray-200 · gray-700 Medium) — 내 평가 홈 담당 표기와 같은 모양 */}
          {who.roleLabel && (
            <StatusBadge tone="neutral" className="evc-status-badge evmh-owner evnav-who-role">
              {who.roleLabel}
            </StatusBadge>
          )}
        </div>
      )}

      {(groups.length > 0 || desc || subTabs.length > 0) && (
        <div className="evnav-views">
          {groups.length > 0 ? (
            <div className={joined ? 'evnav-groups is-joined' : 'evnav-groups'} data-testid="evnav-groups">
              {/* 고른 화면이 없는 통은 알약 없이 선다 — SegmentedControl 이 value 가 목록에 없으면 알약을 내린다 */}
              {groups.map((g, gi) => (
                <Fragment key={g.id}>
                  {gi > 0 && <span className="evnav-group-divider" aria-hidden="true" data-testid="evnav-group-divider" />}
                  <SegmentedControl
                    items={g.items}
                    value={activeItemId}
                    onChange={(id) => (allowReselect || id !== activeItemId) && onSelect?.(id)}
                    ariaLabel={g.label}
                  />
                </Fragment>
              ))}
            </div>
          ) : (
            <span />
          )}
          {subTabs.length > 0 && (
            <div className="tl-tabs-row evnav-subviews">
              <Tabs items={subTabs} value={activeSubItemId} onChange={(id) => onSubSelect?.(id)} />
            </div>
          )}
          {!joined && desc && subTabs.length === 0 && <span className="evnav-desc">{desc}</span>}
        </div>
      )}
    </nav>
  );
}
