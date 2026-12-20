/**
 * 매니저 DONE 뷰(PW-430)의 순수 판정 — 컴포넌트 파일에 두지 않는다.
 *
 * `sessionHelpers.js` 와 같은 이유다: 컴포넌트 파일이 컴포넌트 아닌 것을 export 하면
 * Fast Refresh 가 모듈 전체를 재실행해 편집 중 상태가 날아간다. 그리고 이 판정은
 * **소비처(pivit-work)의 폴링 조건**과 같아야 하므로 캔버스 소유로 두면 안 된다 —
 * 화면은 「분석 중」이라고 말하는데 폴링은 이미 멈춰 있는 어긋남이 생긴다.
 */

/**
 * DONE 화면 배너의 상태 — 「지금 무슨 단계인지」를 하나로 판정한다 (policy §6.1).
 *
 * 녹음을 올린 회차는 서버가 **전사 뒤에** 요약을 만든다(PW-275). 종료 직후에는
 * 요약이 없는 게 정상이고, 그 사이를 침묵으로 두면 매니저는 기다려야 하는지 다시
 * 눌러야 하는지 알 수 없다.
 *
 * | 반환 | 뜻 |
 * |---|---|
 * | `transcribing` | 전사가 도는 중 (`sttStatus === 'processing'`) |
 * | `summarizing` | 전사는 끝났는데 요약이 아직 없다 |
 * | `summarizing-no-recording` | 녹음이 없는 회차의 요약 대기 — 오지 않을 전사를 기다리지 않게 문구를 가른다 |
 * | `failed` | 전사 실패 + 요약도 아직 없다 |
 * | `failed-summarized` | 전사 실패 + 메모로 만든 요약이 있다 (PW-2630) — 띠는 `failed` 와 같다 |
 * | `skipped` | 전사는 돌았는데 유효 발화가 0건이고, 요약이 있다 (PW-627) |
 * | `skipped-summarizing` | 위와 같은데 요약이 아직 없다 |
 * | `ready` | 요약이 있다 |
 *
 * 요약이 **있으면** 「요약을 기다리는 중」보다 우선한다 — 대화 원문 없이 만든 요약도 요약이라
 * 자리표시로 가리지 않는다.
 *
 * 🔴 **전사 실패·전사 중은 요약보다 먼저 본다** (PW-2630). 서버는 전사가 깨져도 메모로 요약을
 * 만든다. 그때 `ready`(초록 「AI 분석 완료」)로 넘어가면 매니저는 대화가 분석된 줄 알고,
 * [다시 시도]도 사라진다. 다시 시도한 뒤(`processing`)도 같다 — 요약을 먼저 보면 누르자마자
 * 초록이 되고 폴링이 멈춰 다시 받아쓴 결과를 못 받는다. 요약 자체는 띠 아래에 그대로 보인다.
 *
 * 🔴 **`skipped` 만은 요약보다 먼저 본다** (PW-627 · policy §11.7 G4). 요약은 메모로
 * 만들어지므로 거의 늘 도착하는데, 그때 `ready`(초록 「AI 분석 완료」)로 넘어가면
 * 대화가 없던 녹음을 화면이 「분석 완료」라고 말한다 — 이 상태가 막으려는 바로 그것이다.
 */
export function doneBannerState(session) {
  const stt = session?.sttStatus ?? null;
  const hasSummary = !!(session?.aiSummary && String(session.aiSummary).trim());
  if (stt === 'skipped') return hasSummary ? 'skipped' : 'skipped-summarizing';
  if (stt === 'processing') return 'transcribing';
  if (stt === 'failed') return hasSummary ? 'failed-summarized' : 'failed';
  if (hasSummary) return 'ready';
  return stt === null ? 'summarizing-no-recording' : 'summarizing';
}

/** 요약 글이 있는가 — 공백뿐이면 없는 것이다. */
/**
 * 목록 «AI 요약 1줄» 자리에 넣을 맨 앞 결론 — 요약이 «결론 1~2문장 + 빈 줄로 나뉜 주제 문단»이 된 뒤(pivit-work PW-3738 ·
 * 1on1 정책 §6.2-C «요약 본문»)로 첫 빈 줄 앞까지만. 문단이 하나뿐인 옛 요약은 그대로.
 */
export function summaryLead(text) {
  return String(text ?? '').trim().split(/\n\s*\n/)[0].trim();
}

export const hasSummaryText = (session) =>
  !!(session?.aiSummary && String(session.aiSummary).trim());

/**
 * 팀원 화면 — 이 끝난 회차의 요약을 **지금 만드는 중**인가 (PW-2125 · policy §10.7.6-A).
 *
 * 🔴 «요약이 없다»로 정하지 않는다. 요약이 끝내 안 생기는 회차(AI 사용 한도로 건너뜀 · 실패 · 요청 누락 ·
 * 생성 중 중단)가 영영 «AI 분석 중»으로 남았다. 서버가 요청 시각으로 재서 `summaryGenerating` 으로 준다.
 * 값이 없으면(옛 서버 · 알 수 없는 회차) 만들고 있지 않다로 본다(같은 절 ②).
 */
export const isSummaryGenerating = (session) =>
  session?.summaryGenerating === true && !hasSummaryText(session);

/**
 * 아직 서버가 만들고 있는 중인가 — **소비처의 폴링 조건이 이 함수다.**
 *
 * 🔴 `failed`(전사 실패)도 「진행 중」이다. 서버는 전사가 깨져도 **요약을 계속
 * 만든다**(`summarizeAfterTranscription` 은 전사 실패 뒤에도 돌아간다). 여기서
 * 멈추면 잠시 뒤 도착하는 요약을 화면이 영원히 못 받는다.
 *
 * 확정 상태는 요약이 있는 `ready` · `skipped` · `failed-summarized` 셋이다. 다만 「영원히 안 오는 경우」가
 * 있으므로, 폴링을 무한히 도는 것은 소비처가 시도 횟수로 끊는다 — 그건 이 판정의
 * 몫이 아니다.
 */
export const isDonePending = (state) =>
  state !== 'ready' && state !== 'skipped' && state !== 'failed-summarized';

/**
 * 대표 감정 — 긍정·중립·부정 비율 중 가장 큰 쪽 (기획 arch-1on1-ai-spec NEW-06
 * `dominant_sentiment` · PW-1486).
 *
 * 저장하지 않고 비율에서 바로 낸다 — 그래야 이 판정이 생기기 전 회차에도 같은 값이 선다.
 * 값이 같으면 **부정 → 중립 → 긍정** 순으로 앞선 쪽이다: 긍정과 부정이 같은 회차를
 * 「긍정」으로 부르면 매니저가 볼 신호를 딱지가 가린다. 값이 없거나 합이 0 이면 `null`.
 *
 * @returns {'positive'|'neutral'|'negative'|null}
 */
export function dominantSentiment(tone) {
  if (!tone) return null;
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  const order = ['negative', 'neutral', 'positive'];
  let best = null;
  for (const key of order) {
    if (num(tone[key]) > 0 && (best === null || num(tone[key]) > num(tone[best]))) best = key;
  }
  return best;
}

/** 대표 감정 딱지의 뜻(`StatusBadge` tone). 비율 막대와 같은 색 갈래다. */
export const SENTIMENT_BADGE_TONE = {
  positive: 'success',
  neutral: 'neutral',
  negative: 'danger',
};
