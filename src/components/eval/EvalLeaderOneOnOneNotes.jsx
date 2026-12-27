/**
 * 하향 리뷰 근거 «원온원 기록»의 내용 (pivit-work PW-4231) — 근거 칸의 두 배치가 함께 쓴다.
 * notes: 글 하나, 또는 `{ items: string[], notes: string[] }`. notes 줄은 옅은 글씨(«AI 미팅 요약 없음 (2/17)»), 둘 다 비면 emptyText.
 */
export default function EvalLeaderOneOnOneNotes({ notes, emptyText, textClass = 'evlr-ev-text', emptyClass = 'evlr-ev-muted' }) {
  if (typeof notes === 'string') return <p className={textClass}>{notes}</p>;
  if (notes.items.length + notes.notes.length === 0) {
    return <p className={emptyClass} data-testid="evl-ev-oneonone-empty">{emptyText}</p>;
  }
  return (
    <>
      {notes.items.map((text, i) => (
        <p className={textClass} key={i} data-testid="evl-ev-oneonone-item">{text}</p>
      ))}
      {notes.notes.map((note) => (
        <p className="evlr-ev-muted" key={note} data-testid="evl-ev-oneonone-note">{note}</p>
      ))}
    </>
  );
}
