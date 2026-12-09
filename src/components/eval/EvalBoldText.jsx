/**
 * EvalBoldText — 문구 안의 `**굵게**` 만 굵은 글자로 그린다. 꼬리 글·안내 라벨용.
 * 팀 평가 관리 캘리브레이션 화면들(위원회 · 대상자 상세)이 함께 쓴다 (2026-12-09 파일당 부품 하나로 뗌).
 */
export default function EvalBoldText({ text }) {
  return String(text || '')
    .split('**')
    .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}
