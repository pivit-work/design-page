/**
 * 회의록 주요 논의 본문 아래 «값 — 뜻» 숫자 점 목록 (pivit-work PW-3738 · spec-minutes §5.3).
 * 회의록 검토 화면(MeetingRecordContent)과 외부 공유 링크 화면이 같은 모양으로 그린다.
 * 글씨 크기·줄 높이·색은 감싸는 본문에서 물려받는다. 숫자가 없으면 아무것도 그리지 않는다.
 */
export default function MeetingDiscussionFigures({ figures }) {
  if (!figures?.length) return null;
  return (
    <ul className="mtg-record-bullet-list mtg-record-discussion-figures">
      {figures.map((f, j) => (
        <li key={`${f.value}-${j}`}>{f.value} — {f.meaning}</li>
      ))}
    </ul>
  );
}
