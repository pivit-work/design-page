import { useCallback, useState } from 'react';
import { EvalShellNav } from './components';
import StateSwitcher from './devtools/StateSwitcher.jsx';
import { useKnobs } from './devtools/knobs.js';
import { EVAL_NAV, EVAL_ENTRY, EVAL_DOMAINS, EVAL_ROLE_LABEL, locate, isMine } from './eval-demo/nav.js';
import { EVAL_VIEWS } from './eval-demo/views.js';
import './eval-cycle.css';

/**
 * EvalPage — 「평가」 메뉴 데모 (page wrapper).
 *
 * 평가 캔버스들은 값만 받아 그리는 순수 부품이라(pivit-work 가 값을 넘긴다) 이 저장소 안에서는
 * 볼 자리가 없었다. 디자인 작업을 여기서 이어 가려고 데모 값을 넘겨 세운다 (2026-12-09).
 *
 * 원본은 design-agent `screens/eval/*.html` (42 화면). 내비 구성은 그쪽 `eval-nav.js` 를 그대로 옮긴
 * `eval-demo/nav.js`, 화면마다 캔버스에 넘길 데모 값은 `eval-demo/<묶음>.jsx` 의 등록부가 갖는다.
 * 화면 id 는 원본 파일 이름이라 주소 `?v=team-status` 로 원본 `team-status.html` 과 맞대 볼 수 있다.
 *
 * 역할(구성원 · 매니저 · 어드민) 전환은 앱에 없는 검토용 장치라 상태 스위처에 둔다(원본도 dev 독에 둔다).
 */

const ROLE_KNOB = {
  key: 'role',
  label: '역할',
  options: [
    { value: 'default', label: EVAL_ROLE_LABEL.member },
    { value: 'manager', label: EVAL_ROLE_LABEL.manager },
    { value: 'admin', label: EVAL_ROLE_LABEL.admin },
  ],
};
const SHEET_KNOB = {
  key: 'sheet',
  label: '작성·리포트 화면',
  options: [
    { value: 'default', label: '화면을 덮는 창 (onClose 를 준다)' },
    { value: 'inline', label: '본문 자리 (onClose 없음)' },
  ],
};
// 모든 화면의 knob 을 한 벌로 — 주소(?knobs=)에서 값을 읽을 때 화면이 아직 안 정해져 있어도 받는다
const ALL_KNOBS = [ROLE_KNOB, SHEET_KNOB, ...Object.values(EVAL_VIEWS).flatMap((v) => v.knobs || [])];
// 화면을 덮는 창으로 뜨는 화면 — design-agent 시안에서 `.sheet` 로 그린 셋. 동료 리뷰는 시안이 본문 페이지(2열)다
// 하향 리뷰도 큰 창(2026-12-09 사용자 결정 «동료 리뷰 작성 큰 창처럼») — 닫으면 평가 현황으로(데모가 정한다)
const SHEET_VIEWS = new Set(['self-review', 'peer-review', 'upward-review', 'my-report', 'downward-review']);

function readView() {
  return new URLSearchParams(window.location.search).get('v') || '';
}
function writeView(view) {
  const params = new URLSearchParams(window.location.search);
  params.set('v', view);
  window.history.replaceState(window.history.state, '', `${window.location.pathname}?${params}`);
}

export default function EvalPage() {
  const { values: k, set: setKnob, reset: resetKnobs } = useKnobs(ALL_KNOBS);
  const role = k.role === 'default' ? 'member' : k.role;
  const [rawView, setRawView] = useState(readView);
  const view = rawView && locate(role, rawView) ? rawView : EVAL_ENTRY[role].regular;
  const go = useCallback((v) => {
    setRawView(v);
    writeView(v);
  }, []);

  const nav = EVAL_NAV[role];
  const { domain, item } = locate(role, view);
  const sections = nav[domain].map((sec, i) => ({
    id: `s${i}`,
    label: sec.map((it) => it.label).join(' · '),
    items: sec.map((it) => ({ id: it.view, label: it.label })),
  }));
  const mine = isMine(view);
  const who = {
    name: nav.who.name,
    dept: nav.who.dept,
    ...(mine ? { title: nav.who.title, roleLabel: '구성원 (피평가자)' } : {}),
  };

  const entry = EVAL_VIEWS[view];
  const closeProps =
    SHEET_VIEWS.has(view) && k.sheet !== 'inline' ? { onClose: () => go('my-home'), closeLabel: '닫기' } : {};
  const spec = [ROLE_KNOB, ...(SHEET_VIEWS.has(view) ? [SHEET_KNOB] : []), ...(entry?.knobs || [])];

  return (
    <div className="evnav-shell" data-eval-view={view} data-eval-role={role}>
      <EvalShellNav
        domains={EVAL_DOMAINS}
        activeDomain={domain}
        onDomainChange={(d) => go(EVAL_ENTRY[role][d])}
        sections={sections}
        activeItemId={item.view}
        onSelect={go}
        who={who}
        subItems={(item.tabs || []).map((x) => ({ id: x.view, label: x.label }))}
        activeSubItemId={view}
        onSubSelect={go}
      />
      {/* 내비의 42 화면 모두 등록부에 있다 — 없는 화면은 locate 가 못 찾아 역할의 첫 화면으로 간다 */}
      {entry && (
        <div key={`${role}:${view}`} style={{ display: 'contents' }}>
          {entry.render({ role, k, go, closeProps })}
        </div>
      )}
      <StateSwitcher
        spec={spec}
        values={k}
        onChange={(key, value) => {
          setKnob(key, value);
          // 역할을 바꾸면 그 역할에 없는 화면이 남지 않게 첫 화면으로 간다
          if (key === 'role') go(EVAL_ENTRY[value === 'default' ? 'member' : value].regular);
        }}
        onReset={() => {
          resetKnobs();
          go(EVAL_ENTRY.member.regular);
        }}
        note="역할 · 화면 상태를 바꾼다 (앱에 없는 검토용 장치)"
      />
    </div>
  );
}
