/**
 * BrandNoticeText — 특별 안내 창의 글 한 벌(머리글 · 묶음 · 맺음말). `BrandNoticeModal` 이 옛 글 · 새 글 두 벌을 겹쳐 쓴다.
 *
 * @param {string} [eyebrow] 제목 위 작은 줄
 * @param {string} title 큰 제목
 * @param {string} [lead] 제목 아래 설명. 줄바꿈(\n)을 그대로 보인다
 * @param {{ key?: string, title: string, items: string[] }[]} [sections] 묶음들 — 제목 + 점 목록
 * @param {string} [closing] 맺음말. 줄바꿈(\n)을 그대로 보인다
 */
export default function BrandNoticeText({ eyebrow, title, lead, sections = [], closing }) {
  return (
    <>
      <div className="brand-notice-intro">
        {eyebrow && <p className="brand-notice-eyebrow">{eyebrow}</p>}
        <h2 className="brand-notice-title">{title}</h2>
        {lead && <p className="brand-notice-lead">{lead}</p>}
      </div>

      {sections.map((section, i) => (
        <section key={section.key ?? i} className="brand-notice-section">
          <h3 className="brand-notice-section-title">{section.title}</h3>
          <ul className="brand-notice-list">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}

      {closing && (
        <div className="brand-notice-section">
          <p className="brand-notice-closing">{closing}</p>
        </div>
      )}
    </>
  );
}
