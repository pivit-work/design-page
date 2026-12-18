import { createContext } from 'react';

/**
 * 로그인 전 화면의 언어 바꾸기 줄에 줄 값 (pivit-work PW-3932).
 *
 * 로그인 · 비밀번호 재설정 · 회원가입 · 초대 수락 화면이 저마다 다른 캔버스로 `LoginShell` 을 그려서,
 * 캔버스마다 prop 을 뚫는 대신 앱이 화면 바깥에서 한 번 깔면 틀이 읽는다. 값이 없으면 줄을 그리지 않는다.
 *
 * 값: { label, value, options: [{ value, label }], onChange(value) }
 */
export const LoginLanguageContext = createContext(null);
