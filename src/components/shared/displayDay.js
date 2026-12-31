/**
 * 화면에 보이는 날짜의 두 꼴 (pivit-work PW-4387 · 공통 글 정책서 «날짜») — 앱의 `lib/displayDay.ts` 와 같은 규칙이다.
 * 표 · 목록 · 기록 · 적는 칸은 `recordDay`(`2026-12-15`), 문장 · 카드 · 칩 · 단추 · 일정은 `sentenceDay`
 * (올해 `12월 15일`, 올해가 아니면 `2025년 12월 15일`). 부품마다 날짜 글자를 새로 만들지 않는다.
 *
 * 값은 Date · 순간(ISO) · 달력일(`YYYY-MM-DD`)을 받는다. 달력일은 시간대로 옮기지 않는다.
 * 못 읽는 값은 빈 글이다. `opts`
 *   time      뒤에 시각을 붙인다 — 한국어 ` 15:00`, 영어 `, 3:00 PM`(기록 꼴은 ` 3:00 PM`)
 *   weekday   (문장 꼴) `12월 15일 (화)`
 *   timeZone  순간을 읽을 시간대 — 안 주면 브라우저 시간대
 *   today     보는 사람의 오늘(`YYYY-MM-DD`) — 안 주면 브라우저의 오늘
 *   locale    화면 언어 — 안 주면 `<html lang>`
 *   year      (문장 꼴) 영어 화면에서 올해여도 연도를 붙인다 — `Dec 15, 2026`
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

const CLOCK = /(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?![\d:]|\s?[AP]M|\s–\s\d{1,2}:\d{2}\s[AP]M)/g;

/** 글 속의 `15:00` 을 화면 언어의 시각으로 — 영어 `3:00 PM`, 한국어는 받은 그대로. 하루 끝 `24:00` 은 그대로 둔다. */
export function clockText(text, locale) {
  const shown = String(text ?? '');
  if (isKoreanLocale(locale)) return shown;
  return shown.replace(CLOCK, (_, h, m) => `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'AM' : 'PM'}`);
}

/** 기간 사이의 부호 — 한국어 `~`, 영어 `–`. */
export const rangeMark = (locale) => (isKoreanLocale(locale) ? '~' : '–');
const EN_SPAN = ` ${rangeMark('en')} `;

const ENGLISH_CLOCK = /^(\d{1,2}:\d{2}) ([AP]M)$/;
const ENGLISH_MONTH = /^([A-Z][a-z]{2}) (\d{4})$/;
const ENGLISH_DAY = /^((?:[A-Z][a-z]{2}, )?[A-Z][a-z]{2} \d{1,2})(?:, (\d{4}))?$/;

/**
 * 이미 만든 날짜 · 시각 글 두 개를 잇는다. 한국어는 `korean` 을 그대로 끼운다. 영어는 ` – ` 이고,
 * 오전 · 오후가 같으면 뒤에 한 번(`8:00 – 8:30 AM`), 해가 같으면 연도도 뒤에 한 번, 해를 걸치면 양쪽에 붙인다.
 */
export function spanText(from, to, { korean = ' ~ ', locale } = {}) {
  const [a, b] = [from ?? '', to ?? ''];
  if (isKoreanLocale(locale)) return `${a}${korean}${b}`;
  const [start, end] = [clockText(a, locale), clockText(b, locale)];
  const [c1, c2] = [ENGLISH_CLOCK.exec(start), ENGLISH_CLOCK.exec(end)];
  if (c1 && c2) return `${c1[2] === c2[2] ? c1[1] : start}${EN_SPAN}${end}`;
  const [m1, m2] = [ENGLISH_MONTH.exec(start), ENGLISH_MONTH.exec(end)];
  if (m1 && m2) return `${m1[2] === m2[2] ? m1[1] : start}${EN_SPAN}${end}`;
  const [d1, d2] = [ENGLISH_DAY.exec(start), ENGLISH_DAY.exec(end)];
  if (!d1 || !d2 || (!d1[2] && !d2[2])) return `${start}${EN_SPAN}${end}`;
  const thisYear = todayIsoInZone().slice(0, 4);
  const [y1, y2] = [d1[2] ?? thisYear, d2[2] ?? thisYear];
  return `${y1 === y2 ? d1[1] : `${d1[1]}, ${y1}`}${EN_SPAN}${d2[1]}, ${y2}`;
}

const withTime = (text, day, locale, gap = ' ') => (day.time ? `${text}${gap}${clockText(day.time, locale)}` : text);

/** 표 · 목록 · 기록 · 적는 칸의 날짜 — `2026-12-15`. 시각을 붙이면 영어는 `2026-12-15 3:00 PM`. */
export function recordDay(value, opts = {}) {
  const day = readDay(value, opts);
  return day ? withTime(day.iso, day, opts.locale) : '';
}

/** 문장 · 카드 · 칩 · 단추 · 일정의 날짜 — 올해 `12월 15일`, 올해가 아니면 `2025년 12월 15일`. 영어는 `Dec 15` · `Dec 15, 2025`. */
export function sentenceDay(value, opts = {}) {
  const day = readDay(value, opts);
  if (!day) return '';
  const sameYear = (opts.today ?? todayIsoInZone()).slice(0, 4) === day.iso.slice(0, 4);
  if (!isKoreanLocale(opts.locale)) {
    const options = {
      month: 'short',
      day: 'numeric',
      ...(sameYear && !opts.year ? {} : { year: 'numeric' }),
      ...(opts.weekday ? { weekday: 'short' } : {}),
    };
    let text;
    try {
      text = new Intl.DateTimeFormat(resolveUiLocale(opts.locale), options).format(day.date);
    } catch {
      text = new Intl.DateTimeFormat('en', options).format(day.date);
    }
    return withTime(text, day, opts.locale, ', ');
  }
  const text = `${sameYear ? '' : `${day.y}년 `}${day.m}월 ${day.d}일`;
  return withTime(opts.weekday ? `${text} (${WEEKDAYS[day.date.getDay()]})` : text, day, opts.locale);
}

const DAY_IN_TEXT = /\b\d{4}-\d{2}-\d{2}(?![\dT])/g;
const SPAN_IN_TEXT = /\b(\d{4}-\d{2}-\d{2}) ?~ ?(\d{4}-\d{2}-\d{2})(?![\dT]| \d{1,2}:)/g;

/**
 * 문구 틀에 끼울 글 속의 달력일만 문장 꼴로 바꾼다 — `2026-12-15 18:00` 은 `12월 15일 18:00`,
 * `2026-12-15 ~ 2026-12-19` 는 `12월 15일 ~ 12월 19일`. 이미 문장 꼴이거나 날짜가 아닌 글은 받은 그대로다.
 * 영어 화면은 `Dec 15, 6:00 PM` · `Dec 15 – Dec 19`.
 */
export function dayInText(text, opts = {}) {
  const shown = String(text ?? '');
  const day = (iso) => sentenceDay(iso, opts) || iso;
  if (isKoreanLocale(opts.locale)) return shown.replace(DAY_IN_TEXT, day);
  const joined = shown
    .replace(SPAN_IN_TEXT, (_, a, b) => spanText(day(a), day(b), { locale: opts.locale }))
    .replace(/(\d{4}-\d{2}-\d{2}) (?=\d{1,2}:\d{2})/g, '$1, ')
    .replace(DAY_IN_TEXT, day)
    .replace(/ ~ (?=[A-Z][a-z]{2} \d)/g, EN_SPAN);
  return clockText(joined, opts.locale);
}
