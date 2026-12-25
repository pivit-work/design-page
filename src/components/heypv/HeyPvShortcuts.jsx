import { useRef } from 'react';
import Button from '../shared/Button.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import useKeepReadingSpot from './useKeepReadingSpot.js';

/**
 * Hey, PV 단축 화면(pivit-work PW-4075 · 기획 `V. CEO-비서/screen-ceo-assistant-home.policy.md` §3 · §3-1 · §4 · 시연판 «단축 화면»).
 *
 * 첫 화면을 왼쪽으로 밀거나 맨 아래 줄을 누르면 오른쪽에서 들어온다. 맨 위 «‹ 첫 화면»을 누르거나 오른쪽으로 밀면 닫힌다
 * — 밀기 판정은 앱(pivit-work `useHeyPvSwipe`)이 하고, 이 부품은 `open` 에 따라 들어오고 나간다.
 * 디자이너 원본이 아직 없어 기획 시연판의 배치(.ks · .first · .keys · .kg · .key)를 따랐고 모양은 `heypv.css` 에 있다
 * — design-review 대상(개발이 먼저 만든 화면 · HeyPvCanvas 와 같다).
 *
 * state: loading(값 자리 회색 막대 · 버튼은 누를 수 있다) · ready · failed(맨 위 안내 + [다시 불러오기] · 값 «—»)
 *        · offline(맨 위 «인터넷에 연결되어 있지 않습니다» · 값 «—»)
 */

/** 누르는 동안 옅어진다(home.policy §5) — 눌림은 속성으로(`[data-pressed]`) */
function pressProps() {
  const on = (e) => e.currentTarget.setAttribute('data-pressed', 'true');
  const off = (e) => e.currentTarget.removeAttribute('data-pressed');
  return { onPointerDown: on, onPointerUp: off, onPointerCancel: off, onPointerLeave: off };
}

function KeyValue({ state, value, tone, labels }) {
  if (state === 'loading') {
    return <Skeleton data-testid="heypv-key-skeleton" inline width={56} height={12} radius={4} className="hpv-keywait" />;
  }
  const text = state === 'failed' || state === 'offline' ? labels.valueDash : value ?? labels.noRecord;
  const toned = state === 'ready' && value != null && tone;
  return <span data-testid="heypv-key-value" className={`hpv-keyvalue${toned ? ` is-toned is-${tone}` : ''}`}>{text}</span>;
}

const HEY_PV_SHORTCUT_LABELS = {
  closeShortcuts: '첫 화면 · 오른쪽으로 밀면 닫힙니다',
  closeShortcutsAria: '첫 화면으로 닫기',
  shortcutsAria: '단축 화면',
  firstLookTitle: '오늘 먼저 보실 것',
  firstLookCount: '오늘 먼저 보실 것 {{n}}가지',
  firstLookEmpty: '지금 먼저 보실 것은 없습니다',
  shortcutsFailed: '지금 값을 불러오지 못했습니다',
  shortcutsRetry: '다시 불러오기',
  shortcutsOffline: '인터넷에 연결되어 있지 않습니다',
  noRecord: '기록 없음',
  valueDash: '\u00a0',
  shortcutGroups: { report: '리포트', goal: '목표와 사람', money: '돈과 인원', signal: '조직 신호' },
  shortcutKeys: {
    rTeam: '팀 보고서',
    rMine: '내 리포트',
    rEval: '성과평가',
    rOrg: '조직 현황',
    goal: '목표 현황',
    people: '사람 투입',
    idle: '여유 있는 사람',
    cost: '이번 달 인건비',
    hr: '입사와 퇴사',
    share: '조직별 비중',
    cond: '컨디션',
    gap: '1on1 공백',
    win: '이번 주 성과',
    eval: '평가 진행',
  },
};

export default function HeyPvShortcuts({
  open = false,
  state = 'ready',
  firstLooks = [],
  groups = [],
  labels: labelsIn = {},
  onClose = () => {},
  onRetry = () => {},
  onPick = () => {},
}) {
  const labels = {
    ...HEY_PV_SHORTCUT_LABELS,
    ...labelsIn,
    shortcutGroups: { ...HEY_PV_SHORTCUT_LABELS.shortcutGroups, ...(labelsIn.shortcutGroups ?? {}) },
    shortcutKeys: { ...HEY_PV_SHORTCUT_LABELS.shortcutKeys, ...(labelsIn.shortcutKeys ?? {}) },
  };
  const bodyRef = useRef(null);
  useKeepReadingSpot(bodyRef);
  const showFirst = state === 'ready' || state === 'loading';
  const title =
    state === 'ready' && firstLooks.length
      ? labels.firstLookCount.replace('{{n}}', String(firstLooks.length))
      : labels.firstLookTitle;
  return (
    <section
      data-testid="heypv-shortcuts"
      // 앱의 밀기 판정(pivit-work useHeyPvSwipe)이 이 표시로 단축 화면을 찾는다
      data-heypv-shortcuts=""
      data-open={open ? 'true' : 'false'}
      aria-label={labels.shortcutsAria}
      aria-hidden={open ? undefined : 'true'}
      inert={!open}
      className="hpv-keys-panel"
    >
      <button
        type="button"
        data-testid="heypv-shortcuts-close"
        aria-label={labels.closeShortcutsAria}
        onClick={onClose}
        {...pressProps()}
      >
        <span aria-hidden="true">‹</span>
        <span>{labels.closeShortcuts}</span>
      </button>

      <div ref={bodyRef} data-testid="heypv-shortcuts-body" className="hpv-keys-body">
        {state === 'failed' && (
          <div role="alert" data-testid="heypv-shortcuts-failed" className="hpv-alert">
            <span>{labels.shortcutsFailed}</span>
            <Button variant="secondary" size="sm" onClick={onRetry} {...pressProps()}>{labels.shortcutsRetry}</Button>
          </div>
        )}
        {state === 'offline' && (
          <p role="alert" data-testid="heypv-shortcuts-offline" className="hpv-alert">
            {labels.shortcutsOffline}
          </p>
        )}

        {showFirst && (
          <>
            <h2>{title}</h2>
            {state === 'ready' && firstLooks.length === 0 && (
              <p data-testid="heypv-first-empty" className="hpv-sub hpv-first-empty">{labels.firstLookEmpty}</p>
            )}
            {firstLooks.length > 0 && (
              <div data-testid="heypv-first-looks" className="hpv-first">
                {firstLooks.map((f) => (
                  <button
                    key={f.kind}
                    type="button"
                    data-testid="heypv-first-look"
                    data-tone={f.tone}
                    onClick={() => onPick(f.ask)}
                    {...pressProps()}
                  >
                    <i aria-hidden="true" />
                    <span>
                      {/* 큰 글은 두 줄까지 «…», 작은 글은 줄이지 않는다(§3-1) */}
                      <span data-testid="heypv-first-title" className="hpv-first-title">{f.title}</span>
                      <span data-testid="heypv-first-sub" className="hpv-sub">{f.sub}</span>
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        <div data-testid="heypv-key-groups" className="hpv-keys">
          {groups.map((g) => (
            <div key={g.id} data-testid="heypv-key-group" className="hpv-keygroup">
              <h3>{labels.shortcutGroups[g.id] ?? g.id}</h3>
              <div className={`hpv-keygrid${g.id === 'report' ? ' is-plain' : ''}`}>
                {g.keys.map((k) => {
                  const plain = g.id === 'report';
                  return (
                    <button
                      key={k.id}
                      type="button"
                      data-testid="heypv-key"
                      data-key={k.id}
                      onClick={() => onPick(k.ask)}
                      {...pressProps()}
                    >
                      <b>{labels.shortcutKeys[k.id] ?? k.id}</b>
                      {!plain && <KeyValue state={state} value={k.value} tone={k.tone} labels={labels} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
