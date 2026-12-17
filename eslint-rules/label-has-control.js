/**
 * 이름표(`<label>`)가 입력 칸과 이어져 있는지 본다 (pivit-work PW-3897).
 *
 * 왜: 결제 · 구독 › 청구 정보의 «사업자명» 같은 이름표가 칸 옆에 나란히 그려지기만 하고 칸과
 * 이어져 있지 않았다. 이름표를 눌러도 칸으로 커서가 가지 않고, 화면 읽기 프로그램이 칸 이름을 읽지
 * 못하고, 자동 시험이 칸 이름으로 칸을 찾지 못했다. 공용 FormField 는 처음부터 이어 두었지만,
 * 그 부품을 안 쓰고 이름표와 칸을 따로 그린 화면 열몇 곳이 빠져 있었다.
 *
 * 통과하는 모양:
 *   - `<label htmlFor={id}>` — 칸에 같은 id 를 단다(id 는 useId() 로 만든다)
 *   - `<label>…<input/>…</label>` — 칸을 이름표 안에 넣어 감싼다(체크박스·라디오 줄)
 *
 * 칸이 없는 글자 묶음(묶음 제목 등)에 `<label>` 을 쓰지 않는다 — `<span>`·`<div>` 로 그린다.
 * 모양은 className·style 이 정하므로 태그를 바꿔도 보이는 것은 같다.
 *
 * pivit-work 저장소에 같은 규칙이 있다(frontend/eslint-rules/). 양쪽에 둔다.
 */

// 이름표 안에 들어 있으면 «감싸서 이었다»로 보는 칸. 소문자는 HTML 칸, 대문자는 칸을 그리는 공용 부품.
const CONTROL_TAGS = new Set(['input', 'select', 'textarea'])
const CONTROL_COMPONENT = /(Input|Select|Checkbox|Radio|Switch|Textarea|TextArea|Toggle|Picker|Field|DateTime)$/

const nameOf = (node) => {
  const n = node.openingElement.name
  if (n.type === 'JSXIdentifier') return n.name
  if (n.type === 'JSXMemberExpression') return n.property.name
  return ''
}

const isChildrenRef = (e) =>
  !!e &&
  ((e.type === 'Identifier' && e.name === 'children') ||
    (e.type === 'MemberExpression' && !e.computed && e.property.name === 'children'))

const hasControlInside = (node) => {
  for (const child of node.children || []) {
    if (child.type === 'JSXElement') {
      const name = nameOf(child)
      if (CONTROL_TAGS.has(name) || CONTROL_COMPONENT.test(name)) return true
      if (hasControlInside(child)) return true
    } else if (child.type === 'JSXExpressionContainer' && isChildrenRef(child.expression)) {
      // <label>{children}</label> — 칸을 받아 감싸는 틀(CsvField 등). 무엇이 들어오는지는 부르는 쪽이 정한다.
      return true
    } else if (child.type === 'JSXExpressionContainer' || child.type === 'JSXFragment') {
      // {cond && <input/>} · {render()} 처럼 식 안에 칸이 있을 수 있다 — 식 안의 JSX 도 훑는다.
      if (exprHasControl(child.type === 'JSXFragment' ? child : child.expression)) return true
    }
  }
  return false
}

const exprHasControl = (node) => {
  if (!node || typeof node !== 'object') return false
  if (node.type === 'JSXElement') {
    const name = nameOf(node)
    return CONTROL_TAGS.has(name) || CONTROL_COMPONENT.test(name) || hasControlInside(node)
  }
  if (node.type === 'JSXFragment') return hasControlInside(node)
  for (const key of Object.keys(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range') continue
    const v = node[key]
    if (Array.isArray(v)) { if (v.some(exprHasControl)) return true }
    else if (v && typeof v === 'object' && v.type && exprHasControl(v)) return true
  }
  return false
}

export default {
  meta: {
    type: 'problem',
    docs: { description: '<label> 은 htmlFor 로 칸을 가리키거나 칸을 감싼다' },
    schema: [],
    messages: {
      unpaired:
        '이름표(<label>)가 칸과 이어져 있지 않다 — 칸에 id(useId())를 달고 htmlFor 로 가리키거나, 칸을 ' +
        '<label> 안에 넣는다. 칸이 없는 글자 묶음이면 <span>·<div> 로 그린다 (PW-3897).',
    },
  },
  create(context) {
    return {
      JSXElement(node) {
        const open = node.openingElement
        if (open.name.type !== 'JSXIdentifier' || open.name.name !== 'label') return
        const hasFor = open.attributes.some(
          (a) => a.type === 'JSXSpreadAttribute' || (a.name && a.name.name === 'htmlFor'),
        )
        if (hasFor || hasControlInside(node)) return
        context.report({ node: open, messageId: 'unpaired' })
      },
    }
  },
}
