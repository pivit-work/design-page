import { useEffect, useState } from 'react';

/**
 * 화면 모드(시스템 · 라이트 · 다크) — 앱 전체에 한 벌. 고르는 자리는 «내 설정 › 화면» 탭.
 *
 * 다크 토큰(tokens-dark.css)은 `[data-theme="dark"]` 아래에서 켜진다. 여기서 그 속성을 <html> 에 달고 떼며,
 * 고른 값은 이 브라우저(localStorage)에 남긴다. 처음 들어온 사람(고른 적 없음)은 라이트다.
 * «시스템» 은 OS 설정(prefers-color-scheme)을 따르고, 보는 중에 OS 가 바뀌면 화면도 따라 바뀐다.
 * 앱이 서버 설정으로 저장하려면 이 모듈 대신 applyThemeMode 만 쓰고 저장은 앱이 한다.
 */
export const THEME_MODES = ['system', 'light', 'dark'];
export const DEFAULT_THEME_MODE = 'light';
const KEY = 'pivit.themeMode';
const EVENT = 'pivit:theme-mode';
const DARK_QUERY = '(prefers-color-scheme: dark)';

const normalize = (mode) => (THEME_MODES.includes(mode) ? mode : DEFAULT_THEME_MODE);

export function readThemeMode() {
  try {
    return normalize(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_THEME_MODE;
  }
}

/** 고른 모드를 실제로 칠할 색(라이트 · 다크)으로 푼다 — «시스템» 은 OS 설정 */
export function resolveThemeMode(mode) {
  if (mode === 'system') {
    return typeof window !== 'undefined' && window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';
  }
  return mode === 'dark' ? 'dark' : 'light';
}

/** <html data-theme> 를 맞춘다 — 라이트는 속성을 뗀다(기본 토큰이 라이트) */
export function applyThemeMode(mode) {
  if (typeof document === 'undefined') return;
  if (resolveThemeMode(mode) === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
}

/** 이 브라우저에서 모드를 고른 적이 있나 — `readThemeMode` 는 없을 때도 «라이트» 를 돌려줘 이것으로 가른다 (pivit-work PW-4327) */
export function hasStoredThemeMode() {
  try {
    return THEME_MODES.includes(localStorage.getItem(KEY));
  } catch {
    return false;
  }
}

/** 저장만 하고 칠하지 않는다 — 지금 화면의 밝기는 그대로 두고 다음에 열리는 화면부터 따르게 할 때 (pivit-work PW-4327) */
export function rememberThemeMode(mode) {
  try { localStorage.setItem(KEY, normalize(mode)); } catch { /* 저장을 못 하는 브라우저는 처음 값으로 남는다 */ }
}

export function setThemeMode(mode) {
  const next = normalize(mode);
  rememberThemeMode(next);
  applyThemeMode(next);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
}

/**
 * 앱이 한 번 건다 — 첫 그림 전에 지난번 모드를 칠하고, «시스템» 일 때 OS 설정이 바뀌면 다시 칠한다.
 * 돌려준 함수를 부르면 듣기를 멈춘다.
 */
export function startThemeMode() {
  applyThemeMode(readThemeMode());
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia(DARK_QUERY);
  const onOs = () => { if (readThemeMode() === 'system') applyThemeMode('system'); };
  mq.addEventListener?.('change', onOs);
  return () => mq.removeEventListener?.('change', onOs);
}

/** [mode, setMode] — 같은 화면의 다른 사용처와 다른 탭(storage 이벤트)에서 바꿔도 따라온다 */
export function useThemeMode() {
  const [mode, setMode] = useState(readThemeMode);
  useEffect(() => {
    const onChange = () => setMode(readThemeMode());
    const onStorage = (e) => { if (e.key === KEY) { applyThemeMode(readThemeMode()); onChange(); } };
    window.addEventListener(EVENT, onChange);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener('storage', onStorage); };
  }, []);
  return [mode, setThemeMode];
}
