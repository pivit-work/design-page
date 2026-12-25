import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { FormModal } from '../frames/index.js';
import TextInput from '../shared/TextInput.jsx';
import { FieldError } from '../shared/FormField.jsx';
import Button from '../shared/Button.jsx';
import { isEnterKey } from '../shared/enterKey.js';

/**
 * 설정 창 «가져올 곳» — 링크를 붙여넣어 등록하는 목록 칸 (pivit-work PW-4078 · Figma).
 *
 * Figma 는 팀 · 폴더 · 파일 목록을 바깥 앱에 주지 않아, 고르는 목록 대신 링크를 받는다(기획 admin-app.jsx `FigmaSources`).
 * 모양은 같은 창의 세로 목록 고르기(`.intg-picker` · PW-1770)를 그대로 쓴다 — 줄 테두리 · 13px 글씨 · 줄 오른쪽 흐린 글.
 *
 * - 값(`draft[field.key]`)은 앱이 준 줄 배열이다: `{ key, kindLabel, url }` 에 앱이 쓸 값을 더 붙여도 된다(그대로 돌려준다).
 * - [등록] · 입력칸 Enter → `onCheck(url, items)` 를 부른다. 앱이 `{ item }` 을 주면 목록 끝에 더하고 칸을 비운다.
 *   `{ error }` 면 칸 아래 빨간 글(칸에 틀림 표시). 확인하는 동안 [등록]은 잠기고 «확인 중»이 된다.
 * - [빼기] 는 목록에서만 뺀다 — [저장]을 눌러야 적용된다(정책서 §7).
 * - `sourceList.emptyNotice` 는 0개일 때, `footNotice` 는 늘 칸 맨 아래에 보인다(여러 줄이면 배열).
 */
export default function AdminIntegrationsSourceList({ field, items, onChange, onCheck }) {
  const cfg = field.sourceList ?? {};
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const errorId = `intg-sources-error-${useId().replace(/:/g, '')}`;
  const list = useMemo(() => (Array.isArray(items) ? items : []), [items]);
  const link = url.trim();
  const latestList = useRef(list);
  useEffect(() => {
    latestList.current = list;
  }, [list]);

  const add = async () => {
    if (!link || checking || !onCheck) return;
    setChecking(true);
    try {
      const res = await onCheck(link, list);
      if (res && res.item) {
        onChange([...latestList.current, res.item]);
        setUrl((typed) => (typed.trim() === link ? '' : typed));
        setError('');
      } else if (res && res.error) {
        setError(res.error);
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <FormModal.Field label={field.label} hint={error ? undefined : field.hint} testId={`intg-setting-${field.key}`}>
      <div className="intg-sources">
        {list.length === 0 && cfg.emptyNotice && (
          <span className="intg-setting-text" data-testid={`intg-sources-empty-${field.key}`}>
            {cfg.emptyNotice}
          </span>
        )}
        {list.length > 0 && (
          <div className="intg-picker">
            <div className="intg-picker-list" role="list">
              {list.map((it) => (
                <div key={it.key} className="intg-picker-item intg-sources-item" role="listitem" data-testid="intg-sources-item">
                  <span className="intg-picker-item-main">
                    <span className="intg-sources-kind">{it.kindLabel}</span>
                    <span className="intg-picker-item-name" title={it.url}>{it.url}</span>
                  </span>
                  <Button
                    className="intg-picker-all"
                    onClick={() => onChange(list.filter((x) => x.key !== it.key))}
                    aria-label={`${cfg.removeLabel ?? ''} ${it.url}`.trim()}
                    data-testid="intg-sources-remove"
                  >
                    {cfg.removeLabel}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="intg-sources-add">
          <TextInput
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setError('');
            }}
            onKeyDown={(e) => {
              if (isEnterKey(e)) {
                e.preventDefault();
                add();
              }
            }}
            invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            placeholder={cfg.placeholder}
            aria-label={cfg.inputLabel}
            data-testid={`intg-sources-input-${field.key}`}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={add}
            disabled={!link || checking}
            pending={checking}
            data-testid={`intg-sources-add-${field.key}`}
          >
            {checking ? (cfg.checkingLabel ?? cfg.addLabel) : cfg.addLabel}
          </Button>
        </div>
        {error && <FieldError id={errorId}>{error}</FieldError>}
        {[cfg.footNotice].flat().filter(Boolean).map((line) => (
          <span key={line} className="intg-picker-hint">{line}</span>
        ))}
      </div>
    </FormModal.Field>
  );
}
