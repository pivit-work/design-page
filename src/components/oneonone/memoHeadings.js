/**
 * 저장된 메모를 «앱이 붙인 제목»마다 나눈다 (pivit-work PW-4348).
 *
 * `headings` 는 `[{ title, list? }]` — 줄 전체가 `## {title}` 인 줄만 제목이다. 그 밖의 `#`·`-` 는 매니저가
 * 직접 쓴 글이라 그대로 둔다. `list` 인 제목 아래의 `- ` 줄만 목록이 되고, 바로 이어진 줄은 그 항목에 붙는다.
 * 제목이 하나도 없으면 `null` — 부르는 쪽이 글을 그대로 보인다.
 */
export function splitMemoHeadings(value, headings) {
  const known = new Map((headings ?? []).map((h) => [`## ${h.title}`, h]));
  const sections = [{ title: null, list: false, lines: [] }];
  for (const line of (value ?? '').split('\n')) {
    const heading = known.get(line.trimEnd());
    if (heading) sections.push({ title: heading.title, list: !!heading.list, lines: [] });
    else sections[sections.length - 1].lines.push(line);
  }
  if (sections.length === 1) return null;
  return sections
    .map(({ title, list, lines }) => ({ title, blocks: list ? listBlocks(lines) : textBlocks(lines) }))
    .filter((s) => s.title || s.blocks.length > 0);
}

function textBlocks(lines) {
  const text = lines.join('\n').replace(/^(?:[^\S\n]*\n)+/, '').trimEnd();
  return text ? [{ text }] : [];
}

function listBlocks(lines) {
  const blocks = [];
  let plain = [];
  let inItem = false;
  const flush = () => {
    blocks.push(...textBlocks(plain));
    plain = [];
  };
  for (const line of lines) {
    if (line.startsWith('- ')) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.items) last.items.push(line.slice(2));
      else blocks.push({ items: [line.slice(2)] });
      inItem = true;
    } else if (inItem && line.trim()) {
      const { items } = blocks[blocks.length - 1];
      items[items.length - 1] += `\n${line}`;
    } else {
      inItem = false;
      plain.push(line);
    }
  }
  flush();
  return blocks;
}
