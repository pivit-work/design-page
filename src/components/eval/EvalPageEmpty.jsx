import EmptyState from '../shared/EmptyState.jsx';
import EmptyPaper from '../shared/EmptyPaper.jsx';

/**
 * 평가 화면의 빈 상태 — Figma PDS 17982:83125 «평가 - 없음»(2026-12-09 사용자 결정 «empty 다른 페이지들도 이렇게»).
 * 옅은 판(bg-field · radius 2xl) 가운데 종이 그림 + 옅은 글자 한 줄(Text md/Medium text-tertiary), 사이 16 · 위아래 80.
 * 설명 줄 · 버튼이 있으면 그 아래에 둔다.
 *
 *   <EvalPageEmpty title="초대된 캘리브레이션 위원회가 없습니다." />
 *   <EvalPageEmpty fill title="아직 피드백이 없어요" />     // 화면에 이것뿐이면 아래 끝까지 채운다
 *
 * @param {import('react').ReactNode} title
 * @param {import('react').ReactNode} [description]
 * @param {import('react').ReactNode} [actions]
 * @param {boolean} [fill=false]  화면 남은 높이를 채운다(부모가 세로 묶음일 때 · 아니면 최소 높이만)
 * @param {string} [baseUrl]      종이 그림 경로 기준(assetUrl)
 */
export default function EvalPageEmpty({ title, description, actions, fill = false, baseUrl = '', className = '', ...rest }) {
  return (
    <EmptyState
      className={['ev-page-empty', fill ? 'is-fill' : '', className].filter(Boolean).join(' ')}
      icon={<EmptyPaper className="ev-page-empty-paper" baseUrl={baseUrl} />}
      title={title}
      description={description || undefined}
      actions={actions}
      {...rest}
    />
  );
}
