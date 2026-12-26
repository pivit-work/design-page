import { useCallback, useEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import { ReadonlyBox } from '../shared/SharedText.jsx';
import ListText from '../snippet/ListText.jsx';

/**
 * 작성 창 칸 아래 «덮이기 전 내 글» — 보기 · 되돌리기 · 되돌리기 취소
 * (pivit-work PW-3498 · 기획 작성 화면 정책 §5-A.3 · §5-A.4 · David 결정 2026-12-25).
 *
 * 새 모양을 만들지 않고 있는 부품만 놓는다 — 버튼은 공용 Button(ghost · sm), 펼친 글은 디자이너 읽기 전용 칸(ReadonlyBox),
 * 실패 글은 같은 창 초안 실패 글(.tl-snippet-draft-note.is-error).
 */
export const DEFAULT_EARLIER_LABELS = {
  show: '덮이기 전 내 글',
  loading: '불러오는 중…',
  restore: '이 글로 되돌리기',
  undo: '되돌리기 취소',
  failed: '덮이기 전 글을 불러오지 못했습니다.',
  retry: '다시 시도',
};

/**
 * 칸마다 펼침 · 받은 글 · 되돌리기 직전 값을 쥔다.
 * @param {{ fields: Record<string, { text?: string }>, load: (key: string) => Promise<string> } | undefined} source
 */
export function useEarlierTexts(source) {
  const [views, setViews] = useState({}); // {[칸]: {open, status: 'loading' | 'ready' | 'failed', text}}
  const [undos, setUndos] = useState({}); // {[칸]: {text, mark, restored}}
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const load = useCallback(
    async (key) => {
      setViews((prev) => ({ ...prev, [key]: { open: true, status: 'loading' } }));
      let next;
      try {
        next = { open: true, status: 'ready', text: await source.load(key) };
      } catch {
        next = { open: true, status: 'failed' };
      }
      if (aliveRef.current) setViews((prev) => ({ ...prev, [key]: next }));
    },
    [source],
  );

  const toggle = (key) => {
    const view = views[key];
    if (view?.open) setViews((prev) => ({ ...prev, [key]: { ...view, open: false } }));
    else if (view?.status === 'ready') setViews((prev) => ({ ...prev, [key]: { ...view, open: true } }));
    else void load(key);
  };

  const dropUndo = useCallback((key) => {
    setUndos((prev) => {
      if (key === undefined) return {};
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const markRestored = (key, before) => {
    setViews((prev) => ({ ...prev, [key]: { ...prev[key], open: false } }));
    setUndos((prev) => ({ ...prev, [key]: { ...before, restored: views[key].text } }));
  };

  /** 그 칸 아래에 무엇을 그리나 — 'none' | 'show' | 'undo' */
  const stateOf = (key, value) => {
    const field = source?.fields?.[key];
    if (!field) return 'none';
    if (undos[key] && undos[key].restored === value) return 'undo';
    const known = views[key]?.text ?? field.text;
    return known !== undefined && known === value ? 'none' : 'show';
  };

  return { views, undos, load, toggle, dropUndo, markRestored, stateOf };
}

export function SnippetEarlierText({ state, view, fieldName, labels, readOnly, onToggle, onRetry, onRestore, onUndo, testId }) {
  const L = { ...DEFAULT_EARLIER_LABELS, ...(labels || {}) };
  if (state === 'none') return null;
  if (state === 'undo') {
    return (
      <Stack direction="row" testId={testId}>
        <Button variant="ghost" size="sm" aria-label={`${fieldName} ${L.undo}`} onClick={() => onUndo()}>
          {L.undo}
        </Button>
      </Stack>
    );
  }
  const loading = view?.status === 'loading';
  const open = !!view?.open && !loading;
  return (
    <Stack gap="lg" testId={testId}>
      <Stack direction="row">
        <Button
          variant="ghost"
          size="sm"
          pending={loading}
          pendingLabel={L.loading}
          showPendingLabel
          aria-label={`${fieldName} ${loading ? L.loading : L.show}`}
          aria-expanded={open}
          onClick={() => onToggle()}
        >
          {L.show}
        </Button>
      </Stack>
      {open && view.status === 'failed' && (
        <Stack direction="row" gap="lg" wrap>
          <span className="tl-snippet-draft-note is-error" role="alert">{L.failed}</span>
          <Button variant="ghost" size="sm" aria-label={`${fieldName} ${L.retry}`} onClick={() => onRetry()}>
            {L.retry}
          </Button>
        </Stack>
      )}
      {open && view.status === 'ready' && (
        <>
          <ReadonlyBox className="tl-snippet-readtext" role="region" aria-label={`${fieldName} ${L.show}`}>
            <ListText text={view.text} />
          </ReadonlyBox>
          {!readOnly && (
            <Stack direction="row">
              <Button variant="ghost" size="sm" aria-label={`${fieldName} ${L.restore}`} onClick={() => onRestore()}>
                {L.restore}
              </Button>
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}
