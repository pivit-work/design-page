import { isKoreanLocale } from '../shared/uiLocale.js';

/** 영어 화면은 이름 칸 폭을 지켜 표가 넓어질 수 있다 — 옆으로 밀어도 이름이 남게 왼쪽에 붙인다 (pivit-work PW-3925). */
export const pinnedName = () => (isKoreanLocale() ? {} : { stickyLeft: 0 });
