/**
 * 화면에 보이는 날짜의 두 꼴 (pivit-work PW-4387 · 공통 글 정책서 «날짜») — 앱의 `lib/displayDay.ts` 와 같은 규칙이다.
 * 표 · 목록 · 기록 · 적는 칸은 `recordDay`(`2026-12-15`), 문장 · 카드 · 칩 · 단추 · 일정은 `sentenceDay`
 * (올해 `12월 15일`, 올해가 아니면 `2025년 12월 15일`). 부품마다 날짜 글자를 새로 만들지 않는다.
 *
 * 값은 Date · 순간(ISO) · 달력일(`YYYY-MM-DD`)을 받는다. 달력일은 시간대로 옮기지 않는다.
 * 못 읽는 값은 빈 글이다. `opts`
 *   time      뒤에 ` HH:mm`(24시간)을 붙인다
 *   weekday   (문장 꼴) `12월 15일 (화)`
 *   timeZone  순간을 읽을 시간대 — 안 주면 브라우저 시간대
 *   today     보는 사람의 오늘(`YYYY-MM-DD`) — 안 주면 브라우저의 오늘
 *   locale    화면 언어 — 안 주면 `<html lang>`
 *   en        한국어가 아닌 화면의 글자를 만드는 함수 `({ y, m, d, mm, dd, time, date, locale }) => 글`.
 *             그 자리가 전부터 보이던 영어 글자를 그대로 둘 때 준다.
 */
import { isoDateInZone, todayIsoInZone } from './calendarDate.js';
import { isKoreanLocale, resolveUiLocale } from './uiLocale.js';

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function clockOf(at, timeZone) {
  const parts = (tz) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
  try {
    return parts(timeZone || undefined);
  } catch {
    return parts(undefined);
  }
}

function readDay(value, { timeZone, time } = {}) {
  if (value === null || value === undefined || value === '') return null;
  const dayOnly = typeof value === 'string' && DAY_ONLY.test(value);
  const at = value instanceof Date ? value : new Date(dayOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(at.getTime())) return null;
  const iso = dayOnly ? value : isoDateInZone(at, timeZone);
  const [y, m, d] = iso.split('-').map(Number);
  return {
    iso, y, m, d,
    mm: iso.slice(5, 7),
    dd: iso.slice(8, 10),
    time: time && !dayOnly ? clockOf(at, timeZone) : '',
    date: new Date(y, m - 1, d),
  };
}

const withTime = (text, day) => (day.time ? `${text} ${day.time}` : text);

/** 표 · 목록 · 기록 · 적는 칸의 날짜 — `2026-12-15`. */
export function recordDay(value, opts = {}) {
  const day = readDay(value, opts);
  if (!day) return '';
  if (opts.en && !isKoreanLocale(opts.locale)) return opts.en({ ...day, locale: resolveUiLocale(opts.locale) });
  return withTime(day.iso, day);
}

/** 문장 · 카드 · 칩 · 단추 · 일정의 날짜 — 올해 `12월 15일`, 올해가 아니면 `2025년 12월 15일`. */
export function sentenceDay(value, opts = {}) {
  const day = readDay(value, opts);
  if (!day) return '';
  const sameYear = (opts.today ?? todayIsoInZone()).slice(0, 4) === day.iso.slice(0, 4);
  if (!isKoreanLocale(opts.locale)) {
    const locale = resolveUiLocale(opts.locale);
    if (opts.en) return opts.en({ ...day, locale });
    const options = {
      month: 'short',
      day: 'numeric',
      ...(sameYear ? {} : { year: 'numeric' }),
      ...(opts.weekday ? { weekday: 'short' } : {}),
    };
    let text;
    try {
      text = new Intl.DateTimeFormat(locale, options).format(day.date);
    } catch {
      text = new Intl.DateTimeFormat('en', options).format(day.date);
    }
    return withTime(text, day);
  }
  const text = `${sameYear ? '' : `${day.y}년 `}${day.m}월 ${day.d}일`;
  return withTime(opts.weekday ? `${text} (${WEEKDAYS[day.date.getDay()]})` : text, day);
}

/**
 * 문구 틀에 끼울 글 속의 달력일만 문장 꼴로 바꾼다 — `2026-12-15 18:00` 은 `12월 15일 18:00`,
 * `2026-12-15 ~ 2026-12-19` 는 `12월 15일 ~ 12월 19일`. 이미 문장 꼴이거나 날짜가 아닌 글, 한국어가 아닌 화면의 글은 받은 그대로다.
 */
export function dayInText(text, opts = {}) {
  return String(text ?? '').replace(/\b\d{4}-\d{2}-\d{2}(?![\dT])/g, (day) => sentenceDay(day, { ...opts, en: () => day }) || day);
}
