import { useEffect, useRef, useState } from 'react';
import { useFieldControl } from './formField.js';
import useSelectAllOnClick from './useSelectAllOnClick.js';

/**
 * TimeInput — 브라우저 기본 시각 칸(`<input type="time">`)을 대신하는 24시간 시각 칸 (PW-793).
 *
 * 🔴 기본 시각 칸은 **브라우저 언어가 표기를 정한다** — 영어 크롬에서는 앱 언어가
 * 한국어여도 `09:00 AM` 으로 보이고, 한국어에서는 `오전 09:00` 이다가 칸이 좁으면
 * 「오전」 만 남는다(PW-435). 앱이 고칠 수 없어서 칸을 바꾼다.
 *
 * 값은 늘 24시간 `HH:MM` — 마감 시각에 「오후 6:00」 을 쓰면 6시인지 18시인지 되묻게
 * 된다(evalScheduleStamp.js 와 같은 이유). `0900`·`9:00`·`9` 처럼 쳐도 칸을 떠날 때
 * `09:00` 으로 맞춘다. 온전하지 않으면 마지막 값으로 되돌린다.
 *
 * 값 규약은 기본 시각 칸과 같다 — `''` 이거나 `HH:MM`. 겉 상자는 호출부 className.
 *
 * `onValidityChange` 를 주면 없는 시각(`25:00`)을 되돌리지 않고 칸에 남긴 채 `false` 를
 * 알린다 (PW-1244). 되돌리면 앞서 비워 둔 칸이 빈 값 그대로 저장돼, 화면이 대신 채운
 * 기본값으로 몰래 바뀌었다. 부르는 쪽이 칸 아래 이유를 띄우고 저장을 막는다.
 *
 * `notifySame` 을 주면 들어 있던 시각과 같은 시각을 쳐도 `onChange` 를 부른다 — «골랐다»와 «손대지 않았다»를
 * 갈라야 하는 칸(내 설정 근무 시간 · pivit-work PW-4347)에서 쓴다. 누르기만 하고 떠나면 부르지 않는다.
 * `onBlank` 를 주면 비운 칸을 `''` 로 알리지 않는다. 떠날 때 'restore' 는 들어 있던 시각으로 되돌리고, 'invalid' 는 틀림으로 알린다.
 *
 * 🔴 디자인 원본이 없는 칸이다 — 평가·어드민·내 설정 화면(디자이너를 기다리지 않고
 * 개발이 만들어도 되는 화면)에서만 쓴다. 그 밖의 화면은 디자이너 카드(PW-803)를 기다린다.
 *
 * 마우스로 눌러 들어오면 글자 전체를 골라 둔다 — 5글자가 꽉 찬 칸(`09:00`)을 누르기만 하고 치면 글자가 안 들어갔다
 * (pivit-work PW-3226). 친 글자가 그 값을 덮어쓴다.
 */
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function normalize(raw) {
  const v = String(raw ?? '').trim().replace(/[.\s]/g, ':');
  if (v === '') return '';
  let m = /^(\d{1,2})$/.exec(v);
  if (m) return pad(m[1], '00');
  m = /^(\d{1,2}):(\d{2})$/.exec(v);
  if (m) return pad(m[1], m[2]);
  m = /^(\d{2})(\d{2})$/.exec(v);
  if (m) return pad(m[1], m[2]);
  m = /^(\d)(\d{2})$/.exec(v);
  if (m) return pad(m[1], m[2]);
  return v;
}
function pad(h, mm) {
  return `${String(Number(h)).padStart(2, '0')}:${mm}`;
}

export default function TimeInput({
  value,
  onChange,
  onValidityChange,
  notifySame = false,
  onBlank,
  className,
  placeholder = 'HH:MM',
  size = 7,
  invalid,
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
  const current = typeof value === 'string' ? value.slice(0, 5) : '';
  const [draft, setDraft] = useState(current);
  // 없는 시각이 칸에 남아 있다 — onValidityChange 를 줄 때만 생긴다.
  const [bad, setBad] = useState(false);
  const selectAll = useSelectAllOnClick({ onMouseDown, onMouseUp });

  // 바깥에서 값이 바뀌면(달력·초기화·서버 값) 칸도 따라간다 — 렌더 중에 맞춘다.
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setDraft(current);
    setBad(false);
  }

  // 틀림이 바뀔 때만 알린다. 부르는 쪽은 매 렌더 새 함수를 넘기므로 ref 로 최신만 든다.
  const validityRef = useRef(onValidityChange);
  useEffect(() => {
    validityRef.current = onValidityChange;
  });
  useEffect(() => {
    validityRef.current?.(!bad);
  }, [bad]);

  const typed = useRef(false);
  const commit = (next) => {
    const picked = notifySame && typed.current;
    typed.current = false;
    if (next !== current || picked) onChange?.(next);
  };

  return (
    <input
      {...rest}
      {...a11y}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      // 틀렸을 때만 공용 틀림 표시를 얹는다 — 평소 클래스는 부르는 쪽이 준 그대로다.
        className={isInvalid ? [className, 'dp-control is-invalid'].filter(Boolean).join(' ') : className}
      value={draft}
      placeholder={placeholder}
      maxLength={5}
      size={size}
      {...selectAll}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        typed.current = true;
        // 고쳐 쓰는 중에 이유를 바로 걷는다 — 틀렸다는 판정은 칸을 떠날 때만 한다.
        if (raw.trim() === '') { setBad(false); if (!onBlank) commit(''); }
        else if (HHMM.test(raw)) { setBad(false); commit(raw); }
      }}
      onBlur={() => {
        const v = normalize(draft);
        if (v === '' && onBlank === 'restore') { typed.current = false; setDraft(current); setBad(false); return; }
        if (v === '' && onBlank === 'invalid') { setDraft(''); setBad(true); return; }
        if (v === '') { setDraft(''); setBad(false); commit(''); return; }
        if (HHMM.test(v)) { setDraft(v); setBad(false); commit(v); return; }
        if (onValidityChange) { setBad(true); return; }
        setDraft(current);
      }}
    />
  );
}
