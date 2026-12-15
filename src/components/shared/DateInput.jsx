import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import DatePicker from './DatePicker.jsx';
import { resolveUiLocale } from './uiLocale.js';
import { useFieldControl } from './formField.js';
import { isIsoDate, normalize } from './dateText.js';
import useSelectAllOnClick from './useSelectAllOnClick.js';

/**
 * DateInput — 브라우저 기본 날짜 칸(`<input type="date">`)을 대신하는 날짜 칸 (PW-793).
 *
 * 🔴 왜 기본 날짜 칸을 안 쓰나: 그 칸의 표시 형식은 **브라우저 언어가 정한다.** 영어
 * 크롬에서는 앱 언어가 한국어여도 `09/29/2026` 으로 보이고, 앱이 바꿀 방법이 없다.
 * 그래서 평가 마법사의 날짜 칸(PW-528 ③ — 「직접 치기」 + 「달력으로 고르기」)을
 * 공용으로 옮겼다. 값은 늘 `2026-09-29` 로 보이고, 누르면 화면 언어의 달력이 뜬다.
 *
 * 값 규약은 기본 날짜 칸과 같다 — `''` 이거나 온전한 `YYYY-MM-DD`. 치는 중인 값
 * (`2026-0`)은 칸 안에만 있고 `onChange` 로 나가지 않는다. 칸을 떠날 때 온전하지
 * 않으면 마지막 값으로 되돌리고, 온전하면 부르는 쪽의 값(`value`)을 보인다 — 빈 값을
 * 받지 않고 다른 값으로 돌리는 칸도 떠나면 그 값이 보인다 (PW-2596).
 *
 * 겉 상자는 **호출부의 className** 이 그린다 — 기존 기본 날짜 칸이 쓰던 클래스를 그대로
 * 넘기면 모양이 안 바뀐다.
 *
 * Props:
 *   value      '' | 'YYYY-MM-DD'
 *   onChange   (value: string) => void — '' 또는 온전한 날짜만
 *   min, max   'YYYY-MM-DD' — 달력에서 이 범위 밖은 못 고른다
 *   locale     화면 언어 (없으면 `<html lang>`)
 *   labels     DatePicker 문구를 직접 줄 때
 *   today      'YYYY-MM-DD' — 달력이 「오늘」로 칠 날. 비어 있는 칸을 열 때 보여 줄 달도 이 날이다.
 *              없으면 브라우저 시계의 오늘. 앱이 사용자 설정 시간대로 오늘을 정할 때 넘긴다 (PW-781)
 *   startView  'day'(기본) | 'year' — 'year' 면 비어 있는 칸의 달력을 연도 보기로 연다.
 *              먼 과거를 고르는 칸(생년월일)이 쓴다. 값이 있으면 그 달의 일 보기다 (PW-1301)
 *   invalid    틀림 표시를 직접 켤 때. `FormField` 안이면 그 틀의 오류 문구를 따른다 (PW-1012)
 *   onRevert   (typed: string) => void — 칸을 떠날 때 친 값이 날짜가 아니어서 마지막 값으로
 *              되돌렸을 때 부른다. 되돌림은 말없이 일어나므로, 부르는 쪽이 그 사실을 칸 옆에
 *              알릴 때 쓴다 (PW-1698)
 *   pickerPlacement  'auto'(기본) | 'below' — 달력을 늘 칸 아래에 연다(DatePicker placement). 'below' 면 칸과 달력을
 *              위치 기준 상자(span.dp-date-anchor · block · relative)로 감싼다 — 달력이 그 상자 기준으로 붙어 창 안쪽
 *              스크롤 칸과 함께 움직인다. 부르는 쪽이 `> input` 으로 칸을 칠했다면 `> .dp-date-anchor > input` 도 함께 (pivit-work PW-2992)
 *   ...rest    aria-label·data-testid·disabled·id·name 등은 칸에 그대로 붙는다
 *
 * 키보드 (pivit-work PW-3226): Tab · Shift+Tab 으로 칸을 떠나면 달력을 닫는다 — 달력은 칸 바로 뒤에 그려져서, 열어 둔 채
 * Tab 하면 다음 자리가 달력의 «이전 달» 버튼이 되어 이어 친 글자(다음 시각 칸 값)가 사라졌다. 달력 안을 Tab 으로 도는
 * 날짜 고르기는 정책서(screen-common-date-picker §5 · §6)에 없다 — 키보드는 칸에 직접 친다.
 * 마우스로 눌러 들어오면 글자 전체를 골라 둔다 — 꽉 찬 칸(10글자)에 친 글자가 안 들어가지 않고 덮어쓴다.
 */

const toDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const toIso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;


/** placement="below" 달력이 칸 기준으로 붙을 위치 기준 상자. 'auto' 는 종전대로 감싸지 않는다(호출부의 `> input` 선택자가 그대로 맞게). */
function Anchor({ below, children }) {
  return below ? <span className="dp-date-anchor">{children}</span> : <>{children}</>;
}

export default function DateInput({
  value,
  onChange,
  min,
  max,
  locale,
  labels,
  className,
  disabled,
  readOnly,
  placeholder = 'YYYY-MM-DD',
  // 기본 날짜 칸만 한 폭 — text 칸의 기본 폭(20자)은 줄 안에서 너무 넓다.
  size = 13,
  today,
  invalid,
  startView = 'day',
  onRevert,
  pickerPlacement = 'auto',
  onMouseDown,
  onMouseUp,
  ...rest
}) {
  // 이름표·오류 문구 틀(FormField) 안에 있으면 그 id·설명·틀림 표시를 받는다 (PW-1012).
  const { isInvalid, ...a11y } = useFieldControl({
    id: rest.id,
    invalid,
    describedBy: rest['aria-describedby'],
  });
  const current = typeof value === 'string' ? value.slice(0, 10) : '';
  const [draft, setDraft] = useState(current);
  const [picker, setPicker] = useState(null);
  // 달력이 떠 있는 동안 Esc 는 달력만 닫는다 — 문서 잡기 단계에서 멈춰 둘러싼 창(ModalLayer · ConfirmModal)이
  // 같이 닫히지 않게 한다(PW-3935 · 확정 창 적용일 칸).
  useEffect(() => {
    if (!picker) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setPicker(null);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [picker]);
  const ref = useRef(null);
  const selectAll = useSelectAllOnClick({ onMouseDown, onMouseUp });

  // 바깥에서 값이 바뀌면(달력·초기화·서버 값) 칸도 따라간다 — 렌더 중에 맞춘다.
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setDraft(current);
  }

  const commit = (next) => {
    if (next === current) return;
    onChange?.(next);
  };

  const onType = (raw) => {
    setDraft(raw);
    const v = normalize(raw);
    if (v === '') commit('');
    else if (isIsoDate(v)) commit(v);
  };

  // 포커스가 칸·달력 밖으로 가면 달력을 닫는다 — Tab 을 창이 먼저 가로채 칸이 키를 못 받는 곳(구성원 일괄 수정 표의
  // 캡처 처리기)·달력 안 버튼(‹ › 를 누른 뒤)에서 Tab 으로 나간 경우(PW-3226 리뷰). 갈 곳이 없는 떠남(null — 사파리는
  // 버튼을 눌러도 포커스를 주지 않는다)은 바깥 누르기(useDismissLayer)가 맡으므로 여기서 닫지 않는다.
  const closeIfLeft = (e) => {
    const to = e.relatedTarget;
    if (!(to instanceof Element)) return;
    if (to === ref.current || to.closest('.dp-datepicker')) return;
    setPicker(null);
  };

  const onBlur = (e) => {
    if (picker) closeIfLeft(e);
    const v = normalize(draft);
    // 온전한 값·빈 칸은 이미 onChange 로 내보냈다. 칸에는 부르는 쪽이 가진 값을 보인다 — 받아들였으면 친 값과 같고,
    // 받지 않았으면(비우면 오늘로 돌리는 칸) 그 값이다. 바깥 값이 그대로면 위의 «따라가기»가 안 돌아 빈 칸이 남았다 (PW-2596).
    if (v === '' || isIsoDate(v)) setDraft(current);
    else {
      setDraft(current);
      // 손대지 않은 칸(바깥 값이 처음부터 온전하지 않은 경우)은 되돌린 것이 없다.
      if (draft !== current) onRevert?.(draft);
    }
  };

  const open = () => {
    if (disabled || readOnly || !ref.current) return;
    setPicker({ rect: ref.current.getBoundingClientRect(), el: ref.current });
  };

  const todayDate = today && isIsoDate(today) ? toDate(today) : undefined;
  // 연도부터 여는 빈 칸은 선택 표시를 하지 않는다 — 오늘을 선택으로 칠하면 2026 이 골라진 것처럼 보인다.
  // 다른 칸의 빈 값은 종전대로 오늘을 넘긴다(일 보기의 빈 칸 표시는 이번 범위 밖 · PW-1301).
  const selected = isIsoDate(current)
    ? toDate(current)
    : startView === 'year'
      ? null
      : (todayDate ?? new Date());

  return (
    <Anchor below={pickerPlacement === 'below'}>
      <input
        {...rest}
        {...a11y}
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        // 틀렸을 때만 공용 틀림 표시를 얹는다 — 평소 클래스는 부르는 쪽이 준 그대로다.
        className={isInvalid ? [className, 'dp-control is-invalid'].filter(Boolean).join(' ') : className}
        value={draft}
        placeholder={placeholder}
        maxLength={10}
        size={size}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(e) => onType(e.target.value)}
        onClick={open}
        {...selectAll}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !picker) { e.preventDefault(); open(); }
          // Tab · Shift+Tab 으로 떠나면 달력을 먼저 지운다 — 브라우저가 다음 자리를 고르기 전에 DOM 에서 빠져야
          // 커서가 달력 버튼이 아니라 다음 칸으로 간다(PW-3226). 값은 칸을 떠날 때(onBlur) 종전대로 맞춘다.
          if (e.key === 'Tab' && picker) flushSync(() => setPicker(null));
        }}
      />
      {picker && (
        <DatePicker
          // 달력이 열린 채 날짜를 온전히 치면 그 달을 보인다 — 정책서 §3 «값이 있으면 그 값의 달»과 같다(PW-3226 · 어니스트 11-30).
          key={isIsoDate(current) ? current.slice(0, 7) : ''}
          anchorRect={picker.rect}
          anchorEl={picker.el}
          selectedDate={selected}
          minDate={min && isIsoDate(min) ? toDate(min) : undefined}
          maxDate={max && isIsoDate(max) ? toDate(max) : undefined}
          locale={resolveUiLocale(locale)}
          labels={labels}
          today={todayDate}
          startView={startView}
          placement={pickerPlacement}
          onSelect={(d) => {
            const iso = toIso(d);
            setDraft(iso);
            commit(iso);
            setPicker(null);
          }}
          onClose={() => setPicker(null)}
          onBlur={closeIfLeft}
        />
      )}
    </Anchor>
  );
}
