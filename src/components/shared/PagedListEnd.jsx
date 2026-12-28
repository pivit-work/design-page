import { useEffect, useRef } from 'react';
import Button from './Button.jsx';
import LoadingState from './LoadingState.jsx';
import Spinner from './Spinner.jsx';
import Stack from './Stack.jsx';
import { NoteText } from './SharedText.jsx';

// 바깥 창도 스크롤되면 목록 끝이 창 아래로 가려진 채 멈춘다 — 화면이 아니라 목록 상자의 끝으로 잰다.
function scrollBoxOf(el) {
  let box = el.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  return box;
}

/**
 * PagedListEnd — 나눠 받는 사람 목록의 끝. OkrMemberPicker(PW-1137)의 목록 끝 세 모양을 값 그대로 꺼냈다.
 * 받는 중 · 못 받음 + [다시 시도] · 더 있으면 끝이 보일 때 onLoadMore. 셋 다 아니면 아무것도 그리지 않는다.
 *
 * search — { loading, loadError, onRetry, hasMore, onLoadMore, loadingLabel, loadErrorLabel, retryLabel }
 */
export default function PagedListEnd({ search }) {
  const {
    loading = false,
    loadError = false,
    onRetry,
    hasMore = false,
    onLoadMore,
    loadingLabel = '불러오는 중…',
    loadErrorLabel = '목록을 불러오지 못했습니다.',
    retryLabel = '다시 시도',
  } = search;
  const endRef = useRef(null);
  const loadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  });
  const watch = hasMore && !loading && !loadError && !!onLoadMore;
  useEffect(() => {
    const el = endRef.current;
    if (!watch || !el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMoreRef.current?.();
      },
      { root: scrollBoxOf(el) },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);

  if (loadError) {
    return (
      <LoadingState size="inline" role="alert">
        <Stack direction="row" gap="sm">
          <NoteText as="span" tone="read">{loadErrorLabel}</NoteText>
          <Button
            variant="secondary"
            size="sm"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onRetry?.()}
          >
            {retryLabel}
          </Button>
        </Stack>
      </LoadingState>
    );
  }
  if (loading) {
    return (
      <LoadingState size="inline" aria-live="polite">
        <Stack direction="row" gap="sm">
          <Spinner size={12} />
          <NoteText as="span" tone="read">{loadingLabel}</NoteText>
        </Stack>
      </LoadingState>
    );
  }
  return watch ? <span ref={endRef} aria-hidden="true" data-load-more-sentinel="" /> : null;
}
