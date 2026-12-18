/**
 * 공용 FormField 의 이름표가 칸 하나와 이어지는지 본다 (pivit-work PW-3897).
 *
 * FormField 는 `group` 이 아니면 `<label htmlFor={id}>` 를 그리고, 안의 칸 하나가 useFieldControl 로 그 id 를 받는다.
 * 그래서 안에 그 훅을 쓰는 칸이
 *   - 0개면(버튼·세그먼트·읽기 글·훅을 안 쓰는 고르기) 이름표가 아무 칸도 안 가리키고,
 *   - 2개 이상이면(시작·끝 날짜 칸 두 개) 같은 id 가 두 번 붙어 둘째 칸은 이름이 없다.
 * 둘 다 이름표를 눌러도 칸으로 안 가고 화면 읽기 프로그램이 칸 이름을 못 읽는다(일정 칸 ScheduleField 가 그랬다).
 *
 * 고치는 법: 칸이 여럿이거나 칸이 아닌 묶음이면 `group` 을 준다 — 이름표가 같은 모양의 묶음 이름(span)이 되고
 * 묶음이 그 이름을 가진다. 훅을 안 쓰는 칸 하나면 FormField 에 `id` 를 주고 그 칸에도 같은 id 를 준다.
 *
 * 글자 그대로 적힌 JSX 만 센다. 안을 모르는 부품(화면이 만든 감싼 부품)이 있으면 «0개»로는 치지 않는다.
 *
 * pivit-work·design-page 두 저장소에 같은 규칙이 있다(frontend/eslint-rules/ · eslint-rules/). 양쪽에 둔다.
 */

// useFieldControl 로 FormField 의 id 를 받는 공용 칸 (design-page src/components/shared)
const HOOKED = new Set([
  'TextInput', 'PasswordInput', 'TextArea', 'Textarea', 'DateInput', 'TimeInput',
  'SearchInput', 'SearchSelect', 'Select', 'Checkbox', 'Radio',
])
// 칸이 아니거나, 칸이어도 FormField 의 id 를 받지 않는 공용 부품 · 글 틀
const NOT_HOOKED = new Set([
  'SegmentedControl', 'Switch', 'Button', 'CustomSelect', 'Chip', 'Stack', 'Inline', 'HintText', 'NoteText',
  'FieldError', 'StatusBadge', 'Tooltip', 'Fragment',
  'SignupChoices', 'MonthWheelField', // 버튼 묶음 · 버튼으로 여는 달 고르기
])
// 안에 칸을 여럿 그리는 묶음 부품 — 둘로 센다
const MANY = new Set(['StudioCondRows', 'ApprovalFormEditorItems', 'EventBasisFields'])
// 이름표가 가리킬 수 없는 고르기 — 이것이 들어 있으면 옆에 칸이 더 있어도(때에 따라 나오는 일수 칸) 묶음이다
const PICKERS = new Set(['SegmentedControl', 'Switch'])
// 화면 안에서 칸 하나를 그리는 함수 — daysInput(…) · personSelect(…)
const CONTROL_CALLS = /^[a-z]\w*(Input|Select)$/
const HTML_FIELD = new Set(['input', 'textarea', 'select'])
// FormField 와 그것을 그대로 감싼 틀(label·group 을 넘긴다) — 틀 안쪽은 {children} 이라 부르는 자리에서 센다
const FIELD_FRAMES = new Set(['FormField', 'SignupField', 'RecordField', 'MRow'])

const nameOf = (el) => {
  const n = el.openingElement.name
  if (n.type === 'JSXIdentifier') return n.name
  if (n.type === 'JSXMemberExpression') return n.property.name
  return ''
}
// 이름만으로 «글자»라 단정할 수 있는 것만 — tokenText() 처럼 칸을 그리는 함수도 Text 로 끝난다
const TEXT_CALLS = /^(t|fmt|format[A-Z]\w*|String|Number)$/
const isTextCall = (callee) =>
  (callee.type === 'Identifier' && TEXT_CALLS.test(callee.name)) ||
  (callee.type === 'MemberExpression' && !callee.computed && ['t', 'join', 'toLocaleString', 'toFixed'].includes(callee.property.name))
const hasJsx = (node) => {
  if (!node || typeof node !== 'object') return false
  if (node.type === 'JSXElement' || node.type === 'JSXFragment') return true
  if (node.type === 'ConditionalExpression') return hasJsx(node.consequent) || hasJsx(node.alternate)
  if (node.type === 'LogicalExpression') return hasJsx(node.left) || hasJsx(node.right)
  return false
}
const attr = (open, name) => open.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === name)

/**
 * 안의 JSX 를 훑어 { hooked, unknown } 를 센다.
 *   - `a ? <X/> : <Y/>` 는 한 번에 한 갈래만 그려지니 큰 쪽만 센다.
 *   - `.map(…)` 안의 칸은 여럿으로 그려지니 둘로 센다.
 *   - `{children}`·`{field}` 처럼 JSX 가 아닌 값은 무엇이 들지 몰라 «모름».
 */
function census(node, acc = { hooked: 0, unknown: false, picker: false }) {
  if (!node || typeof node !== 'object') return acc
  switch (node.type) {
    case 'JSXElement': {
      const name = nameOf(node)
      const open = node.openingElement
      if (PICKERS.has(name)) acc.picker = true
      if (HOOKED.has(name)) {
        // 자기 id 를 직접 받은 칸은 FormField 의 id 를 쓰지 않는다
        if (!attr(open, 'id')) acc.hooked += 1
      } else if (MANY.has(name)) {
        acc.hooked += 2
      } else if (HTML_FIELD.has(name)) {
        const type = attr(open, 'type')
        const hidden = type && type.value && type.value.type === 'Literal' && ['hidden', 'file'].includes(type.value.value)
        if (!attr(open, 'id') && !hidden) acc.unknown = true // 직접 그린 칸 — 이 규칙은 그 id 를 알 수 없다
      } else if (/^[A-Z]/.test(name) && !NOT_HOOKED.has(name)) {
        acc.unknown = true
      }
      for (const c of node.children) census(c, acc)
      // 속성은 JSX 를 넘긴 것만 본다(icon={<X/>} · extra={on && <X/>}) — onChange={() => …} 같은 함수는 칸이 아니다
      for (const a of open.attributes) {
        if (a.type !== 'JSXAttribute' || !a.value) continue
        const v = a.value.type === 'JSXExpressionContainer' ? a.value.expression : a.value
        if (hasJsx(v)) census(v, acc)
      }
      return acc
    }
    case 'JSXFragment':
      for (const c of node.children) census(c, acc)
      return acc
    case 'JSXExpressionContainer':
      return census(node.expression, acc)
    case 'JSXText': case 'JSXEmptyExpression': case 'Literal': case 'TemplateLiteral':
      return acc
    case 'Identifier': case 'MemberExpression': case 'CallExpression': {
      if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.property.name === 'map') {
        const inner = census(node.arguments[0], { hooked: 0, unknown: false, picker: false })
        acc.hooked += inner.hooked * 2
        acc.unknown = acc.unknown || inner.unknown
        acc.picker = acc.picker || inner.picker
        return acc
      }
      // 글자를 만드는 부름(t('…') · fmt(…) · 날짜 글)은 칸이 아니다
      if (node.type === 'CallExpression' && isTextCall(node.callee)) return acc
      if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && CONTROL_CALLS.test(node.callee.name)) {
        acc.hooked += 1
        return acc
      }
      if (node.type === 'CallExpression') { for (const a of node.arguments) census(a, acc) }
      acc.unknown = true
      return acc
    }
    case 'ConditionalExpression': {
      const a = census(node.consequent, { hooked: 0, unknown: false, picker: false })
      const b = census(node.alternate, { hooked: 0, unknown: false, picker: false })
      acc.hooked += Math.max(a.hooked, b.hooked)
      acc.unknown = acc.unknown || a.unknown || b.unknown
      acc.picker = acc.picker || a.picker || b.picker
      return acc
    }
    case 'LogicalExpression':
      return census(node.right, acc)
    case 'ArrowFunctionExpression': case 'FunctionExpression':
      return census(node.body, acc)
    case 'BlockStatement':
      for (const st of node.body) if (st.type === 'ReturnStatement') census(st.argument, acc)
      return acc
    default:
      acc.unknown = true
      return acc
  }
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'FormField 의 이름표는 안의 칸 하나와 이어진다 — 칸이 여럿이거나 없으면 group' },
    schema: [],
    messages: {
      none:
        'FormField 안에 이름표가 가리킬 칸이 없다(버튼·세그먼트·읽기 글뿐) — 묶음이면 `group` 을 주고, ' +
        '훅을 안 쓰는 칸 하나면 FormField 와 그 칸에 같은 `id` 를 준다 (PW-3897).',
      many:
        'FormField 안에 이름표가 가리킬 칸이 {{n}}개라 같은 id 가 겹친다 — `group` 을 주고 칸마다 aria-label 을 단다 (PW-3897).',
    },
  },
  create(context) {
    return {
      JSXElement(node) {
        if (!FIELD_FRAMES.has(nameOf(node))) return
        const open = node.openingElement
        if (open.attributes.some((a) => a.type === 'JSXSpreadAttribute')) return
        if (attr(open, 'group') || !attr(open, 'label')) return
        const { hooked, unknown, picker } = node.children.reduce((acc, c) => census(c, acc), { hooked: 0, unknown: false, picker: false })
        if (hooked >= 2) context.report({ node: open, messageId: 'many', data: { n: hooked } })
        // id 를 준 FormField 는 훅을 안 쓰는 칸에 같은 id 를 직접 줬을 수 있어 «0개»로는 치지 않는다(«2개 이상»은 그대로 잰다)
        else if (!attr(open, 'id') && (picker || (hooked === 0 && !unknown)) && node.children.some((c) => c.type !== 'JSXText'))
          context.report({ node: open, messageId: 'none' })
      },
    }
  },
}
