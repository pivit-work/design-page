import assetUrl from './assetUrl.js';

/**
 * 빈 화면의 종이 그림 — 라이트는 paper-empty.svg, 다크는 paper-empty-dark.svg (Figma 17963:81492 «Paper» 다크).
 * 두 장을 함께 그리고 `[data-theme="dark"]` 로 하나만 보인다(empty-state.css) — 다크 토큰이 켜지는 기준과 같아
 * 화면 모드를 어디서 거는지 몰라도 된다. 크기는 지금처럼 쓰는 곳의 className(예: 84px)이 정한다.
 *
 * @param {string} [props.className] 두 그림에 함께 붙는 크기 클래스
 * @param {string} [props.baseUrl]   assetUrl 기준 경로
 */
export default function EmptyPaper({ className = '', baseUrl = '' }) {
  const cls = className ? `${className} ` : '';
  return (
    <>
      <img className={`${cls}paper-empty-light`} src={assetUrl(baseUrl, 'paper-empty.svg')} alt="" aria-hidden="true" />
      <img className={`${cls}paper-empty-dark`} src={assetUrl(baseUrl, 'paper-empty-dark.svg')} alt="" aria-hidden="true" />
    </>
  );
}
