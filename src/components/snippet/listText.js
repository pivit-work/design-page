/**
 * 스니핏 본문 «목록만» 쓰기·읽기 규칙 (pivit-work PW-3855 · 기획서 작성 화면 정책 §2-1 «목록 쓰기»).
 *
 * 줄이 `- ` · `• ` · `숫자. ` 로 시작하면 목록 줄이다(앞 공백은 들여쓰기로 남긴다).
 * 다른 마크다운(굵게·링크·제목)은 해석하지 않는다. 저장 값은 쓴 글 그대로다 — 여기서는 바꾸지 않는다.
 * 기획 시안 `snippet-app.jsx` 의 `continueListOnEnter` · `ListText` 를 순수 함수로 옮겼다.
 */

/** 목록 줄 머리 — [1] 앞 공백 · [2] 기호(«- »·«• »·«3. ») · [3] 번호 */
export const LIST_LINE_RE = /^(\s*)(- |• |(\d+)\. )/;

/**
 * 줄 끝 Enter 를 목록 이어 쓰기로 바꾼 결과. 목록 줄이 아니면 null(그냥 줄바꿈).
 *   - 글이 있는 목록 줄: 줄바꿈 + 같은 들여쓰기 + 같은 기호(번호는 하나 더)
 *   - 기호만 있는 줄: 그 기호를 지우고 목록을 끝낸다(줄바꿈 없음)
 * 선택 영역이 있으면(selectionStart ≠ selectionEnd) 손대지 않는다.
 * @returns {{ value: string, caret: number } | null}
 */
export function continueListText(value, selectionStart, selectionEnd = selectionStart) {
  const text = String(value ?? '');
  const pos = selectionStart;
  if (pos == null || pos !== selectionEnd) return null;
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
  const line = text.slice(lineStart, pos);
  const m = line.match(LIST_LINE_RE);
  if (!m) return null;
  if (line.slice(m[0].length).trim() === '') {
    return { value: text.slice(0, lineStart) + text.slice(pos), caret: lineStart };
  }
  const marker = m[3] ? `${Number(m[3]) + 1}. ` : m[2];
  const ins = `\n${m[1]}${marker}`;
  return { value: text.slice(0, pos) + ins + text.slice(pos), caret: pos + ins.length };
}

/**
 * 읽는 자리에서 그릴 덩이로 나눈다. 이어진 일반 줄은 한 덩이(빈 줄도 그대로 남는다),
 * 이어진 같은 종류 목록 줄은 한 목록이다.
 * 번호 목록은 줄마다 쓴 번호를 그대로 든다(`nums`) — «12. 14 회의 / 12. 15 배포» 를 12 · 13 으로 다시 매기지 않는다.
 * @returns {Array<{ kind: 'text', text: string } | { kind: 'ul' | 'ol', start?: number, nums?: number[], items: string[] }>}
 */
export function parseListBlocks(value) {
  const blocks = [];
  for (const line of String(value ?? '').split('\n')) {
    const m = line.match(LIST_LINE_RE);
    const kind = m ? (m[3] ? 'ol' : 'ul') : 'text';
    const last = blocks[blocks.length - 1];
    if (kind === 'text') {
      if (last && last.kind === 'text') last.text += `\n${line}`;
      else blocks.push({ kind, text: line });
    } else {
      const body = line.slice(m[0].length);
      if (last && last.kind === kind) {
        last.items.push(body);
        if (kind === 'ol') last.nums.push(Number(m[3]));
      } else
        blocks.push(
          kind === 'ol' ? { kind, start: Number(m[3]), nums: [Number(m[3])], items: [body] } : { kind, items: [body] },
        );
    }
  }
  return blocks;
}

/** 목록 줄이 하나라도 있나 — 없으면 읽는 자리는 종전처럼 글만 그린다. */
export function hasListLine(value) {
  return String(value ?? '').split('\n').some((line) => LIST_LINE_RE.test(line));
}
