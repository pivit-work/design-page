import { useId, useState } from 'react';
import SidePanelShell from '../shared/SidePanelShell.jsx';
import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import TextArea from '../shared/TextArea.jsx';
import { CloseGlyph } from '../shared/lineIcons.jsx';
import { ChevronRightIcon } from './evalIcons.jsx';

/**
 * EvalTemplatePreviewPanel — 템플릿 보관함 «미리보기» 오른쪽 패널(보기 전용).
 *
 * 원본: design-agent `screens/eval/template-library.html?modal=preview` (`.side-panel.tpl-preview`) · PLAN §3-E.
 * 머리(이름 · «유형 · 프리셋 · 버전») → 평가 항목 N개(구성원이 받는 평가지 모양, 입력은 잠금) → 등급 체계 → 사용 이력(접힘) →
 * 발 줄 [닫기] [복제] [편집].
 *
 * 순수 컴포넌트 — 값은 모두 props.
 *
 * @param {object}   props.template  { name, desc }
 * @param {object}   props.preview   { sections:[{ title?, items:[{ text, kind:'text'|'grade'|'score', kindLabel, ai? }] }],
 *                                     grades:[{ name, desc, ratio? }], gradeMode?, usage:[글] }
 * @param {string[]} props.gradeNames 등급 라벨 칸 — 예: ['탁월','충족','미흡']
 * @param {number}   [props.scoreMax=5]
 * @param {Function} props.onClose
 * @param {Function} [props.onDuplicate] · [props.onEdit] — 없으면 버튼을 그리지 않는다
 * @param {object}   [props.labels]
 */
const DEFAULT_LABELS = {
  previewItems: '평가 항목 {n}개',
  previewReadOnly: '보기 전용',
  previewNote: '구성원이 실제로 받게 되는 평가지 형태입니다 · 입력은 비활성입니다',
  previewNoItems: '평가 항목이 없습니다',
  previewGroupCount: '{n}개 항목',
  previewAiDraft: 'AI 초안',
  previewAiPlaceholder: 'AI 초안이 생성되는 자리입니다',
  previewGradeTitle: '등급 체계 {n}단계',
  previewUsage: '사용 이력 {n}건',
  previewUsageEmpty: '아직 사용된 적 없습니다.',
  previewClose: '닫기',
  duplicate: '복제',
  edit: '편집',
};
const fill = (s, vars) => Object.entries(vars).reduce((t, [k, v]) => t.split(`{${k}}`).join(String(v)), s);

export default function EvalTemplatePreviewPanel({ template, preview, gradeNames = [], scoreMax = 5, onClose, onDuplicate, onEdit, labels }) {
  const L = { ...DEFAULT_LABELS, ...(labels || {}) };
  const titleId = useId();
  const [usageOpen, setUsageOpen] = useState(false);
  const sections = preview?.sections ?? [];
  const itemCount = sections.reduce((n, s) => n + s.items.length, 0);
  const usage = preview?.usage ?? [];

  return (
    <SidePanelShell as="aside" centered onClose={onClose} closeOnEscape className="evtl-preview" ariaLabelledBy={titleId} testId="evtl-preview">
      <header className="evtl-preview-head">
        <h2 id={titleId} className="evtl-preview-title">{template.name}</h2>
        {template.desc && <p className="evtl-preview-desc">{template.desc}</p>}
        <button type="button" className="tl-group-modal-close evtl-preview-x" aria-label={L.previewClose} onClick={onClose}>
          <CloseGlyph size={20} />
        </button>
      </header>
      <div className="evtl-preview-body">
        <section className="evtl-pv-sec">
          <div className="evtl-pv-head">
            <span>{fill(L.previewItems, { n: itemCount })}</span>
            <StatusBadge tone="neutral" className="evx-plain-tag">{L.previewReadOnly}</StatusBadge>
          </div>
          {itemCount === 0 ? (
            <p className="evtl-pv-empty">{L.previewNoItems}</p>
          ) : (
            <p className="evtl-pv-note">{L.previewNote}</p>
          )}
          {sections.map((s, si) => (
            <div className="evtl-pv-group" key={s.title ?? si}>
              {s.title && (
                <div className="evtl-pv-head">
                  <span>{s.title}</span>
                  <span className="evtl-pv-count">{fill(L.previewGroupCount, { n: s.items.length })}</span>
                </div>
              )}
              {s.items.map((q) => (
                <div className="evtl-pv-q" key={q.text}>
                  <div className="evtl-pv-q-head">
                    <span className="evtl-pv-q-text">{q.text}</span>
                    <StatusBadge tone="neutral" className="evx-plain-tag">{q.kindLabel}</StatusBadge>
                    {q.ai && <StatusBadge tone="ai" className="evx-plain-tag">{L.previewAiDraft}</StatusBadge>}
                  </div>
                  {q.kind === 'text' ? (
                    <TextArea rows={2} disabled placeholder={L.previewAiPlaceholder} aria-label={q.text} />
                  ) : (
                    <div className={`evtl-pv-scale${q.kind === 'grade' ? ' is-grade' : ''}`} aria-hidden="true">
                      {(q.kind === 'grade' ? gradeNames : Array.from({ length: scoreMax }, (_, i) => String(i + 1))).map((v) => (
                        <span className="evtl-pv-scale-item" key={v}>{v}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </section>
        {preview?.grades?.length > 0 && (
          <section className="evtl-pv-group">
            <div className="evtl-pv-head">
              <span>{fill(L.previewGradeTitle, { n: preview.grades.length })}</span>
              {preview.gradeMode && <span className="evtl-pv-count">{preview.gradeMode}</span>}
            </div>
            {preview.grades.map((g) => (
              <p className="evtl-pv-grade" key={g.name}>
                <span className="evtl-pv-grade-name">{g.name}</span>
                <span>{g.desc}</span>
                {g.ratio != null && <span className="evtl-pv-grade-ratio">{g.ratio}%</span>}
              </p>
            ))}
          </section>
        )}
        <section className="evtl-pv-group">
          <Button
            variant="ghost"
            size="sm"
            className="evtl-plain evtl-pv-usage"
            aria-expanded={usageOpen}
            onClick={() => setUsageOpen((v) => !v)}
            data-testid="evtl-preview-usage"
          >
            <span className={usageOpen ? 'evtl-pv-chev is-open' : 'evtl-pv-chev'} aria-hidden="true">
              <ChevronRightIcon size={16} />
            </span>
            {fill(L.previewUsage, { n: usage.length })}
          </Button>
          {usageOpen &&
            (usage.length === 0 ? (
              <p className="evtl-pv-note">{L.previewUsageEmpty}</p>
            ) : (
              usage.map((u) => (
                <p className="evtl-pv-grade" key={u}>{u}</p>
              ))
            ))}
        </section>
      </div>
      <footer className="evtl-preview-foot">
        <Button variant="ghost" className="evtl-plain" onClick={onClose}>{L.previewClose}</Button>
        {onDuplicate && <Button variant="secondary" onClick={onDuplicate}>{L.duplicate}</Button>}
        {onEdit && <Button variant="primary" onClick={onEdit}>{L.edit}</Button>}
      </footer>
    </SidePanelShell>
  );
}
