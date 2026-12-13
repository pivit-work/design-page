import { parseListBlocks } from './listText.js';

/**
 * ListText — 스니핏 본문을 읽는 자리에서 «- »·«• »·«숫자. » 로 시작하는 줄만 글머리표·번호 목록으로 그린다
 * (pivit-work PW-3855 · 기획서 작성 화면 정책 §2-1 «목록 쓰기» ②③). 다른 줄은 쓴 그대로(줄바꿈 유지),
 * 굵게·링크 같은 다른 마크다운 기호는 글자 그대로 둔다. 넘긴 글을 바꾸지 않는다.
 *
 * 글자 크기·굵기·줄 간격·색은 놓인 자리(className)의 값을 그대로 물려받고, 목록은 들여쓰기만 더한다 —
 * 디자이너 주간 회고 목록(.tl-weekly-note-list · .tl-weekly-recommend-list)의 padding-left 20 · margin 0.
 *
 * Props:
 *   text        그릴 글
 *   as          바깥 요소(기본 'div'). 자리의 클래스(2·3줄 자르기 등)는 className 으로 넘긴다
 *   inline      true 면 span 만으로 그린다 — 버튼 안처럼 블록 요소를 둘 수 없는 자리
 *   renderText  줄 글을 그리는 함수(검색어 강조 등) — 안 주면 글 그대로
 *   그 밖의 prop(role·aria-*·data-*)은 바깥 요소에 붙는다
 */
export default function ListText({ text, as: Tag = 'div', inline = false, className, renderText, ...rest }) {
  const draw = (s) => (renderText ? renderText(s) : s);
  const blocks = parseListBlocks(text);
  const rootClass = className ? `dp-list-text ${className}` : 'dp-list-text';
  if (blocks.length === 1 && blocks[0].kind === 'text') {
    return (
      <Tag className={rootClass} {...rest}>
        {draw(blocks[0].text)}
      </Tag>
    );
  }
  const Block = inline ? 'span' : 'div';
  const Item = inline ? 'span' : 'li';
  return (
    <Tag className={rootClass} {...rest}>
      {blocks.map((b, i) => {
        if (b.kind === 'text') {
          // 덩이 끝의 빈 줄은 줄바꿈 보존(pre-wrap)으로도 높이가 안 생긴다 — 목록 사이에 쓴 빈 줄이 사라지지 않게
          // <br> 로 한 줄을 세운다. 맨 끝 덩이는 종전 글처럼 끝 빈 줄을 보이지 않는다.
          const keepBlankEnd = i < blocks.length - 1 && (b.text === '' || b.text.endsWith('\n'));
          return (
            <Block key={i} className="dp-list-text-block">
              {draw(b.text)}
              {keepBlankEnd && <br />}
            </Block>
          );
        }
        const List = inline ? 'span' : b.kind;
        const listProps =
          b.kind === 'ol'
            ? inline
              ? { style: { counterReset: `list-item ${b.start - 1}` } }
              : { start: b.start }
            : {};
        return (
          <List key={i} className={`dp-list-text-list is-${b.kind}`} {...listProps}>
            {b.items.map((it, j) => (
              <Item
                key={j}
                className="dp-list-text-item"
                // 쓴 번호 그대로 — 다시 매기지 않는다
                {...(b.kind === 'ol'
                  ? inline
                    ? { style: { counterSet: `list-item ${b.nums[j]}` } }
                    : { value: b.nums[j] }
                  : {})}
              >
                {draw(it)}
              </Item>
            ))}
          </List>
        );
      })}
    </Tag>
  );
}
