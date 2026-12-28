import { EyeGlyph } from '../shared/lineIcons.jsx';

/**
 * «누가 · 어떻게 보고 있나» 한 줄 — 디자이너 원온원 «보는 범위» 안내(one_on_one.css `.ono-filter-notice`)를 꺼낸 부품.
 * 눈 아이콘 16 + 12 Medium 보조 글자색(회색 · pivit-work PW-3583), 바탕 · 테두리 없음. 값은 frames.css `.dp-frame-view-scope` 에 토큰으로 옮겼다
 * (이 안내를 쓰는 어드민 화면은 one_on_one.css 를 싣지 않는다).
 * 읽는 사람의 권한 · 범위에만 쓴다 — 설명 · 경고 문장은 `NoticeLines`.
 * 설명 줄(`<p>` · `<li>`) 안에도 들어가게 span 으로 그린다. 제목과 설명 사이에 끼면 그 묶음의 간격을 따른다. 화면 맨 위에 혼자 서면 `spaced` — 아래 12 를 띄운다.
 *
 * @param {{ children: import('react').ReactNode, spaced?: boolean, testId?: string }} props
 */
export function ViewScopeNotice({ children, spaced = false, testId }) {
  if (!children) return null;
  return (
    <span className={`dp-frame-view-scope${spaced ? ' is-spaced' : ''}`} data-testid={testId}>
      <EyeGlyph size={16} />
      <span>{children}</span>
    </span>
  );
}
