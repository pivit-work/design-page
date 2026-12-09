import { useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import FormField from '../shared/FormField.jsx';
import TextInput from '../shared/TextInput.jsx';
import Radio from '../shared/Radio.jsx';

/**
 * EvalTemplateDuplicateModal — 템플릿 보관함 «복제» 창: 이름(필수) + 평가 유형(필수) → [확인].
 *
 * 원본: design-agent `screens/eval/template-library.html?modal=duplicate` (`.modal` 이름 칸 · `.tpl-radios`) · PLAN §3-E.
 * 이름이 같은 유형에 이미 있으면 호출부가 `error` 로 알린다(원본 state=name-conflict).
 * 제목·버튼 라벨은 기획에 없어 원본 그대로 «복제» · [취소] [확인] 이다.
 *
 * 순수 컴포넌트 — 값은 모두 props.
 *
 * @param {string}   props.initialName   예: '표준 셀프 리뷰 템플릿 (복사)'
 * @param {Array}    props.types         [{ type, typeLabel }]
 * @param {string}   props.initialType
 * @param {string}   [props.error]       이름 칸 아래 오류 한 줄
 * @param {Function} props.onSubmit      ({ name, type }) => void
 * @param {Function} props.onClose
 * @param {object}   [props.labels]
 */
const DEFAULT_LABELS = {
  title: '복제',
  nameLabel: '이름',
  typeLabel: '평가 유형',
  submit: '확인',
  cancel: '취소',
  close: '닫기',
};

export default function EvalTemplateDuplicateModal({ initialName, types, initialType, error = '', onSubmit, onClose, labels }) {
  const L = { ...DEFAULT_LABELS, ...(labels || {}) };
  const [name, setName] = useState(initialName ?? '');
  const [type, setType] = useState(initialType ?? types[0]?.type);
  return (
    <ModalShell
      title={L.title}
      titleId="evtl-dup-title"
      submitLabel={L.submit}
      cancelLabel={L.cancel}
      closeLabel={L.close}
      canSubmit={name.trim().length > 0 && !!type}
      onClose={onClose}
      onSubmit={() => onSubmit({ name: name.trim(), type })}
      className="evc-fit-shell"
      testId="evtl-dup-modal"
    >
      <div className="evtl-dup-form">
        <FormField label={L.nameLabel} required error={error || undefined}>
          <TextInput value={name} invalid={!!error} onChange={(e) => setName(e.target.value)} data-testid="evtl-dup-name" />
        </FormField>
        <FormField label={L.typeLabel} required group>
          <div className="evtl-dup-types">
            {types.map((t) => (
              <Radio
                key={t.type}
                name="evtl-dup-type"
                value={t.type}
                checked={type === t.type}
                onChange={() => setType(t.type)}
                label={t.typeLabel}
              />
            ))}
          </div>
        </FormField>
      </div>
    </ModalShell>
  );
}
