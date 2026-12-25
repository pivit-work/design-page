import SidePanelShell from './SidePanelShell.jsx';
import Button from './Button.jsx';
import LoadingState from './LoadingState.jsx';
import { CloseGlyph } from './lineIcons.jsx';

/**
 * 어드민 표 줄 상세 창 — admin-spec §7.1 «행을 누르면»(PW-3451 · 2026-12-24 PW-4195 «모두 화면 가운데 창»). 화면 가운데 · 폭 420 ·
 * 뒤는 어둡고 눌리지 않는다 · 바깥 · Esc · ✕ 로 닫힌다. 높이는 내용만큼이고 넘치면 머리 · 바닥은 그대로, 본문만 스크롤한다.
 *
 * 앱의 AdminRowDrawer 와 같은 꼴이다(패키지는 앱을 import 할 수 없어 따로 둔다). 머리·바닥은 구성원 편집 패널 클래스
 * (`admin-emp-panel-header` · `-name` · `-email` · `-footer`)를 그대로 쓴다.
 *
 * 상태: ready(본문) · loading(머리만 보이고 본문 자리에 «로딩 중...») · failed(«내용을 불러오지 못했습니다.» + [다시 시도]) · gone(«지워진 항목입니다.»).
 * 문구는 `labels` — { loading, loadFailed, retry, gone, close }. 쓰는 쪽(호스트)이 앱 `adminTable.drawer.*` 글을 넘긴다.
 */
const ROW_DRAWER_DEFAULT_LABELS = {
  loading: '로딩 중...',
  loadFailed: '내용을 불러오지 못했습니다.',
  retry: '다시 시도',
  gone: '지워진 항목입니다.',
  close: '닫기',
};

const COL = { display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 48px)', minHeight: 0 };
const BODY = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  padding: 'var(--spacing-2xl)',
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--spacing-xl)',
};
const MUTED = { margin: 0, color: 'var(--text-secondary)', fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)' };

export default function RowDrawer({ title, sub, ariaLabel, state = 'ready', onRetry, onClose, children, foot, testId, labels }) {
  const l = { ...ROW_DRAWER_DEFAULT_LABELS, ...labels };
  return (
    <SidePanelShell centered manageFocus onClose={onClose} closeOnEscape ariaLabel={ariaLabel} testId={testId}>
      <div style={COL}>
        <div className="admin-emp-panel-header" style={{ gap: 'var(--spacing-lg)', flexShrink: 0 }} data-testid="admin-drawer-head">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="admin-emp-panel-name" style={{ margin: 0, color: 'var(--fg-primary)' }}>{title}</div>
            {sub != null && sub !== false && (
              <div className="admin-emp-panel-email" style={{ marginTop: 'var(--spacing-xxs)' }}>{sub}</div>
            )}
          </div>
          <button type="button" className="tl-group-modal-close" onClick={onClose} aria-label={l.close} data-close-x data-testid={`${testId}-close`}>
            <CloseGlyph size={20} aria-hidden="true" />
          </button>
        </div>
        <div style={BODY} data-testid={`${testId}-body`}>
          {state === 'loading' && (
            <span data-testid={`${testId}-loading`}>
              <LoadingState size="inline" style={{ color: 'var(--text-secondary)' }}>{l.loading}</LoadingState>
            </span>
          )}
          {state === 'gone' && <p style={MUTED} data-testid={`${testId}-gone`}>{l.gone}</p>}
          {state === 'failed' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)', alignItems: 'flex-start' }} data-testid={`${testId}-failed`}>
              <p style={MUTED}>{l.loadFailed}</p>
              {onRetry && (
                <Button variant="secondary" size="sm" onClick={onRetry} data-testid={`${testId}-retry`}>{l.retry}</Button>
              )}
            </div>
          )}
          {state === 'ready' && children}
        </div>
        {foot && state === 'ready' ? (
          <div className="admin-emp-panel-footer" style={{ alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 }} data-testid="admin-drawer-foot">{foot}</div>
        ) : null}
      </div>
    </SidePanelShell>
  );
}
