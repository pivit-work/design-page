import { useRef, useState } from 'react';
import Icon from '../shared/Icon.jsx';
import OkrSelectMenu from './OkrSelectMenu.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';

/**
 * OkrPeriodSelect — 연도 · 분기 선택 칸 두 개. 디자이너가 대시보드 도구 줄(OkrToolbar)에 그린 것을 값 그대로 꺼냈다.
 * OKR 탭 머리(OkrTabNav)와 도구 줄이 함께 쓴다 (정책서 okr-policy §1.3 · pivit-work PW-4294).
 * 고른 값은 소비자가 갖는다. 바깥 클릭 · Esc · 선택 때 메뉴가 닫힌다.
 *
 * @param {string} [yearLabel] 연도 칸 글자. 없으면 「N년」
 * @param {{ year?: string, quarter?: string }} [ariaLabels] 화면 읽기용 칸 이름 — 지금 값 앞에 붙여 읽는다
 */
export default function OkrPeriodSelect({
  year, years, onYearChange,
  quarter, quarters, onQuarterChange,
  yearLabel, ariaLabels, icons, baseUrl = '',
}) {
  const [openMenu, setOpenMenu] = useState(null); // 'year' | 'quarter' | null
  const rootRef = useRef(null);
  useDismissLayer(() => setOpenMenu(null), rootRef, null, !!openMenu);

  const fields = [
    { id: 'year', text: yearLabel ?? `${year}년`, options: years, value: year, onChange: onYearChange },
    { id: 'quarter', text: quarter, options: quarters, value: quarter, onChange: onQuarterChange },
  ];
  return (
    <div className="okr-toolbar-left" ref={rootRef}>
      {fields.map(({ id, text, options, value, onChange }) => (
        <div className="okr-select-wrap" key={id}>
          <button
            type="button"
            className={`okr-select-btn${openMenu === id ? ' is-open' : ''}`}
            aria-haspopup="listbox"
            aria-expanded={openMenu === id}
            aria-label={ariaLabels?.[id] ? `${ariaLabels[id]} ${text}` : undefined}
            data-testid={`okr-period-${id}`}
            onClick={() => setOpenMenu((prev) => (prev === id ? null : id))}
          >
            <span>{text}</span>
            <Icon src={icons.chevronDown} size={20} color="var(--text-secondary)" baseUrl={baseUrl} />
          </button>
          {openMenu === id && (
            <OkrSelectMenu
              options={options.map((o) => ({ value: o, label: o }))}
              selected={value}
              onSelect={(next) => { onChange(next); setOpenMenu(null); }}
              icons={icons}
              baseUrl={baseUrl}
            />
          )}
        </div>
      ))}
    </div>
  );
}
