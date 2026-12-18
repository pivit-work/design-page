/**
 * 부품 기본 글자에 옛 서비스 이름(PIVIT · Pivit · 피빗)이 다시 들어오지 못하게 막는다 (pivit-work PW-3953).
 *
 * 서비스 이름은 PALBIT, 피빗은 회사 이름이다(2026-12-13). 앱이 문구를 넘기지 않으면 기본 글자가
 * 그대로 보이므로 여기 남은 옛 이름은 새 화면에서 튀어나온다.
 *
 * 회사를 가리키는 글만 통과한다 — 아래 COMPANY. 소문자 pivit(도메인·파일 이름·저장 키)은 이름이 아니라 안 본다.
 */
const COMPANY = /주식회사 피빗|\(주\)피빗|PIVIT 책임|^예: Pivit$/g
const OLD_NAME = /PIVIT|Pivit|피빗/

export default {
  meta: {
    type: 'problem',
    docs: { description: '부품 기본 글자의 서비스 이름은 PALBIT 으로 쓴다 (PW-3953)' },
    messages: {
      oldName: '서비스 이름은 PALBIT 이다 — 회사를 가리키는 글이면 no-old-service-name.js 의 COMPANY 에 더한다 (PW-3953). 받은 글: {{value}}',
    },
    schema: [],
  },
  create(context) {
    function check(node, text) {
      if (typeof text !== 'string' || !OLD_NAME.test(text.replace(COMPANY, ''))) return
      context.report({ node, messageId: 'oldName', data: { value: text.trim().slice(0, 80) } })
    }
    return {
      Literal: (node) => check(node, node.value),
      JSXText: (node) => check(node, node.value),
      TemplateElement: (node) => check(node, node.value.cooked),
    }
  },
}
