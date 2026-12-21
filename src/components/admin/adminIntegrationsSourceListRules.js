/** 칸 수가 모자라면 [저장]을 잠근다 — 등록한 곳이 `minItems` 보다 적으면 수집이 시작되지 않는다(Figma 1개). */
export function sourceListBlocksSave(fields, draft) {
  return (fields ?? []).some(
    (f) => f.kind === 'sourceList' && (f.sourceList?.minItems ?? 0) > (Array.isArray(draft[f.key]) ? draft[f.key].length : 0),
  );
}
