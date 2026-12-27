import Button from './Button.jsx';
import Spinner from './Spinner.jsx';
import { CloseGlyph } from './lineIcons.jsx';
import { closeButtonLabel } from './closeButtonLabel.js';
import { isEnterKey } from './enterKey.js';
import { rememberOpener, returnFocus } from './modalFocus.js';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { uiText } from './uiLocale.js';

/**
 * ConfirmModal — 앱 공용 확인 창.
 *
 * 생김새는 디자이너가 그린 1on1 «회의 종료하기» 확인 창(stesslee cba28e7a `.mtg-end-confirm-*`,
 * Figma 16708-28310)이다 — 400폭 · 오른쪽 위 닫기 X · 16px 제목 · 14px 본문 · 같은 너비 44px 버튼.
 * PW-836 에서 이 창을 공용 부품으로 모을 때 평가 사이클 확인 창 값으로 덮였던 것을 되돌렸다
 * (pivit-work PW-2705). 닫기 X 는 디자이너 클래스 `.tl-group-modal-close`(modal-shell.css)를 쓴다.
 *
 * Esc 와 처음 초점은 창이 갖는다 (pivit-work PW-2705). 전에는 «호스트가 갖는다»였는데, 이 창을 쓰는
 * 쉰 곳 가까이 중 Esc 를 단 곳은 열몇 곳뿐이라 평가 사이클 단계 넘김·연차 정책 삭제·직군 차단 창이
 * Esc 로 안 닫혔고 초점도 화면 바탕에 남았다. 이제 Esc = 닫기 X = 막 누르기 = onCancel 이고,
 * 처음 초점은 [취소](없으면 확인)다 — 읽지 않고 Enter 로 넘기지 않게. Tab 은 창 안에서 돈다. 창 안의 칸이 autoFocus 로
 * 이미 초점을 가져갔으면 건드리지 않는다. 약속(promise) 같은 나머지 동작은 호스트가 갖는다.
 * `document.body` 직속 포털로 그린다: 본문 칸(`.content-area`)이 `position: fixed`
 * 라 자기 스태킹 컨텍스트를 만들어, 그 안에서 그리면 막이 왼쪽 메뉴를 못 덮는다.
 *
 * Props:
 *   title, body            제목·본문(문자열 또는 노드). body 가 null/undefined 면 본문 칸을 그리지 않는다
 *   confirmLabel, cancelLabel
 *   danger                 확인 버튼을 위험(빨강)으로
 *   hideCancel             취소 버튼을 그리지 않는다 — 답을 받지 않는 «안내»
 *   busy                   확인이 처리되는 동안 두 버튼을 잠근다. 막 클릭은 호스트가 onCancel 에서 거른다
 *                          (확인 문구를 「저장 중…」으로 바꾸는 것도 호스트가 confirmLabel 로 한다)
 *   confirmDisabled        확인 버튼만 잠근다(취소는 그대로) — 이름을 똑같이 쳐야 지울 수 있는 확인처럼
 *                          조건이 맞을 때까지 확인을 막는 창 (PW-836 — 조직도 스쿼드 삭제)
 *   onConfirm, onCancel    막을 눌러도, 닫기 X 를 눌러도 onCancel. 막을 연달아 누른 두 번째부터(click detail ≥ 2)는 닫지 않는다 —
 *                          창을 여는 버튼을 두 번 눌러도 창이 남게 (pivit-work PW-3952)
 *   closeLabel             닫기 X 의 읽어 주는 이름 (기본 '닫기')
 *   cancelRef, confirmRef  호스트가 초점을 줄 버튼 ref
 *   hideClose              닫기 X 를 그리지 않는다 — 닫을 수 없는 안내(새 버전 안내처럼 onCancel 이 아무것도 안 하는 창).
 *                          눌러도 아무 일이 없는 X 를 두지 않는다 (pivit-work PW-2705)
 *   closeOnEscape          false 면 Esc 로 닫지 않는다(기본 true) — 이름을 쳐야 지우는 창처럼 실수로 닫히면 안 되는 창.
 *                          false 여도 Esc 는 이 창에서 멈춘다(밑의 창·메뉴가 대신 닫히지 않게)
 *   extraLabel, onExtra    취소와 확인 사이의 보조 버튼 하나 — 같은 자리에서 다른 길로 가는 창 (pivit-work PW-2576 «재입사로 진행»).
 *                          없으면 그리지 않는다. busy 일 때 함께 잠긴다
 *   extraTestId            보조 버튼의 data-testid
 *   choices                본문이 고르기(라디오 칸 무리 + 안내 한 줄)인 창 — 제목 아래 16 을 띄우고 본문은 창 폭 전체를 쓴다
 *                          (닫기 X 자리는 제목 줄에만). 기본 창은 본문을 «제목 아래 설명 한 줄»로 여겨 제목 바로 밑(2)에
 *                          붙이고 X 자리 64 를 비워, 고르기 세 줄이 제목에 붙고 안내가 좁게 꺾였다 (pivit-work PW-2997 · 반복 일정 수정)
 *   wide                   앱 창 폭(560 · 표가 든 창과 같은 값) — 버튼 셋의 글이 400 폭에선 두 줄로 꺾이는 창만 켠다 (pivit-work PW-4139 «재직으로 되돌리기»)
 *   zIndex                 막의 겹침 순서 (기본은 CSS 값)
 *   testId                 창의 data-testid (기본 'confirm-dialog')
 *   cancelTestId, confirmTestId  두 버튼의 data-testid (기본 'confirm-dialog-cancel' · 'confirm-dialog-confirm').
 *                          한 화면에 확인 창이 여럿이면 어느 창의 버튼인지 가르려고 둔다 (PW-832)
 */
export default function ConfirmModal({
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = false,
  hideCancel = false,
  busy = false,
  /** busy 동안 확인 버튼에 도는 표시(공용 «요청 중» 층)를 얹는다 — 켠 화면만(기존 화면 모양은 그대로) */
  busySpinner = false,
  confirmDisabled = false,
  extraLabel,
  onExtra,
  extraTestId,
  onConfirm,
  onCancel,
  closeLabel = uiText('닫기', 'Close'),
  cancelRef,
  confirmRef,
  closeOnEscape = true,
  hideClose = false,
  choices = false,
  wide = false,
  zIndex,
  testId = 'confirm-dialog',
  cancelTestId = 'confirm-dialog-cancel',
  confirmTestId = 'confirm-dialog-confirm',
}) {
  const overlayRef = useRef(null);
  // Esc·처음 초점 처리가 그때의 값을 읽는다 — 그리는 중에는 ref 를 만지지 않으므로 효과에서 넣는다.
  const live = useRef({});
  useEffect(() => {
    live.current = { onCancel, busy, closeOnEscape, hideCancel };
  });

  // 닫히면 초점을 연 단추로 돌려준다(pivit-work PW-4024 · arch-design-tokens §6 «닫히면 연 단추로») — 보통 창 안에서 연 확인 창을
  // [계속 고치기]로 닫으면 초점이 창 밖 바탕으로 빠졌다. 처음 초점은 종전 그대로([취소]).
  // 연 단추는 [취소]에 초점을 주는 효과(아래 useEffect)보다 먼저 잡는다.
  // 개발 모드(StrictMode)는 효과를 걸었다 풀었다 다시 건다 — 푼 쪽의 돌려주기가 다시 건 창의 [취소] 초점을 빼앗지 않게 센다.
  const mounted = useRef(0);
  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const at = document.activeElement;
    const back = at && at !== document.body && !overlay?.contains(at) ? at : null;
    const memo = rememberOpener(back, overlay);
    mounted.current += 1;
    return () => {
      mounted.current -= 1;
      queueMicrotask(() => {
        if (mounted.current > 0) return;
        const now = document.activeElement;
        const lost = !now || now === document.body || !now.isConnected || overlay?.contains(now);
        // 메뉴 항목으로 연 확인 창이면 항목은 사라졌다 — 메뉴를 연 단추(⋮)로
        if (lost) returnFocus(back, memo, overlay);
      });
    };
  }, []);

  // 처음 초점 — [취소], 없으면 확인. 칸이 autoFocus 로 가져갔으면 그대로 둔다. 호스트가 뒤에서 다른 곳에 줘도 그것이 이긴다.
  useEffect(() => {
    const modal = overlayRef.current?.firstElementChild;
    if (!modal || modal.contains(document.activeElement)) return;
    const btns = modal.querySelectorAll('.pw-confirm-actions > button');
    (live.current.hideCancel ? btns[btns.length - 1] : btns[0])?.focus();
  }, []);

  // Esc — 문서의 잡기 단계에서 받아 이 창에서 멈춘다. 창 밑의 화면·호스트가 단 Esc 처리는 받지 않는다
  // (둘 다 닫히거나 onCancel 이 두 번 불리지 않게). 확인 창이 겹쳐 있으면 맨 위(나중에 붙은) 것만 닫는다.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' && e.key !== 'Tab' && !isEnterKey(e)) return;
      const all = document.querySelectorAll('.pw-confirm-overlay');
      if (all[all.length - 1] !== overlayRef.current) return;
      if (isEnterKey(e)) {
        // 여는 버튼에서 Enter 를 누른 채 되풀이되면(e.repeat) 처음 초점인 [취소] 가 바로 눌려 창이 열리자마자 닫힌다 (pivit-work PW-3952)
        // 초점이 창 안 단추일 때만 — 글칸에서 Enter 를 누른 채 줄을 여럿 넣는 것은 막지 않는다
        if (e.repeat && document.activeElement?.tagName === 'BUTTON') { e.preventDefault(); e.stopImmediatePropagation(); }
        return;
      }
      if (e.key === 'Tab') {
        // Tab 은 창 안에서 돈다 — 창 밖(막 밑의 화면)으로 초점이 나가지 않게 (aria-modal).
        const items = [...overlayRef.current.querySelectorAll('button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])')]
          .filter((el) => !el.disabled);
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const at = document.activeElement;
        const inside = overlayRef.current.contains(at);
        if (e.shiftKey && (at === first || !inside)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (at === last || !inside)) { e.preventDefault(); first.focus(); }
        return;
      }
      // 창 안 날짜 칸의 달력이 떠 있으면 Esc 는 달력만 닫는다 — 넘겨 DateInput 이 받게 한다(PW-3935)
      if (document.querySelector('.dp-datepicker:not(.is-inline)')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const { onCancel: cancel, busy: isBusy, closeOnEscape: canClose } = live.current;
      if (!isBusy && canClose) cancel?.();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  // 창 안 버튼도 연달아 누른 두 번째(detail ≥ 2)는 받지 않는다 — 창을 연 버튼 자리에 창 안 [삭제]·[취소] 가 오면 두 번째 누름이
  // 그 버튼을 바로 눌러 버린다 (pivit-work PW-3952). 첫 누름(detail 1)과 키보드(detail 0)는 그대로다.
  const once = (fn) => (e) => (e.detail > 1 ? undefined : fn?.(e));

  return createPortal(
    <div
      ref={overlayRef}
      className="pw-confirm-overlay"
      style={zIndex != null ? { zIndex } : undefined}
      onClick={(e) => {
        // 창을 여는 버튼을 빠르게 두 번 누르면 첫 누름에 열린 막이 두 번째 누름을 받는다 — 연달아 누른 두 번째부터(detail ≥ 2)는
        // 막 누르기로 치지 않는다. 안 그러면 창이 열리자마자 닫힌다 (pivit-work PW-3952 · 보상 기준표 [CSV 내려받기])
        if (e.detail > 1) return;
        // 확인이 처리되는 동안(busy)에는 막으로도 닫지 않는다 — 닫기 X·[취소]·Esc 와 같다. 닫혀도 일은 끝까지 가서 «취소한 줄» 알게 된다 (PW-3952)
        if (live.current.busy) return;
        onCancel?.(e);
      }}
      // 두 번째 누름의 mousedown 이 막에 떨어지면 초점이 창 밖(바탕)으로 빠져 처음 초점 [취소] 를 잃는다 — 그 mousedown 만 기본 동작을 막는다 (pivit-work PW-3952)
      onMouseDown={(e) => { if (e.detail > 1 && e.target === e.currentTarget) e.preventDefault(); }}
      data-testid="confirm-dialog-overlay"
    >
      <div
        className={`pw-confirm-modal${choices ? ' is-choices' : ''}${wide ? ' is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
      >
        {!hideClose && (
          <button
            type="button"
            className="tl-group-modal-close"
            aria-label={closeButtonLabel(closeLabel, [hideCancel ? undefined : cancelLabel, extraLabel, confirmLabel])}
            data-testid={`${testId}-close`}
            onClick={once(onCancel)}
            disabled={busy}
          >
            <CloseGlyph size={20} />
          </button>
        )}
        <div className="pw-confirm-header">
          <h3 className="pw-confirm-title">{title}</h3>
          {body !== undefined && body !== null && (
            <div className="pw-confirm-body" data-testid="confirm-dialog-body">
              {body}
            </div>
          )}
        </div>
        <div className="pw-confirm-actions">
          {!hideCancel && (
            <button
              type="button"
              ref={cancelRef}
              className="pw-confirm-btn is-ghost"
              data-testid={cancelTestId}
              onClick={once(onCancel)}
              disabled={busy}
            >
              {cancelLabel}
            </button>
          )}
          {extraLabel && (
            <Button
              className="pw-confirm-btn is-ghost"
              data-testid={extraTestId}
              onClick={once(onExtra)}
              disabled={busy}
            >
              {extraLabel}
            </Button>
          )}
          {/* busy + busySpinner 면 공용 버튼의 «요청 중» 층(button.css 1층 · .dp-btn.is-pending + Spinner)을 얹는다 — 누른 버튼에 도는 표시(pivit-work PW-3464 · 기안 상세 정책서 §5 «처리 중») */}
          <button
            type="button"
            ref={confirmRef}
            className={`pw-confirm-btn ${danger ? 'is-danger' : 'is-primary'}${busy && busySpinner ? ' dp-btn is-pending' : ''}`}
            data-testid={confirmTestId}
            onClick={once(onConfirm)}
            disabled={busy || confirmDisabled}
            aria-busy={(busy && busySpinner) || undefined}
          >
            {busy && busySpinner ? <span className="dp-btn__label">{confirmLabel}</span> : confirmLabel}
            {busy && busySpinner && <Spinner className="dp-btn__spinner" />}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
