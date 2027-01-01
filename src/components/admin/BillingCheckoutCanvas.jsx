import { countWord } from '../shared/labelText.jsx';
import { useId, useState } from 'react';
import Checkbox from '../shared/Checkbox.jsx';
import Radio from '../shared/Radio.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Stack from '../shared/Stack.jsx';
import { AlertCircleGlyph, AlertTriangleGlyph, CheckGlyph, InfoGlyph } from '../shared/lineIcons.jsx';
import { NoticeLines, Panel } from '../frames/index.js';
import { BillingCheckoutSteps, BillingNotice, BillingPage, BillingPageHead } from './kit/BillingSurface.jsx';
import { BILLING_PAGE_WIDTH } from './kit/billingPageWidth.js';
import SeatCountInput from './SeatCountInput.jsx';
import Spinner from '../shared/Spinner.jsx';
import Button from '../shared/Button.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import { won, seatNum } from '../shared/money.js';
import { resolveKoreanParticles as kp } from '../shared/koreanParticle.js';

// ─────────────────────────────────────────────────────────────
// 결제·구독 — 체크아웃 (BillingCheckoutCanvas)  /admin/billing/checkout
// pivit-specs 의 billing-checkout.jsx 시안을 design-page 정본으로 포팅.
//
// PG=포트원+국내 PG 인증결제 → 빌링키(token) 발급 → 첫 결제 즉시.
// 카드 원본 비저장(토큰만) / 금액 서버 재계산.
//
// 결제는 비동기 서버호출이므로 캔버스는 시뮬하지 않는다. payState 는 controlled
// prop 으로 받아 그대로 렌더하고, 결제 버튼 클릭 시 onPay() 만 발화한다.
// 데이터·금액·프로필은 모두 props 로 받는다 (page wrapper 가 fetch·서버 재계산·
// 라우팅·i18n 을 소유). 캔버스는 인라인 스타일로 자기 완결적으로 렌더한다.
// ─────────────────────────────────────────────────────────────

const T = {
  font: 'var(--font-family-body)',
  bg: '#F8FAFC', card: '#fff',
  border: '#E2E8F0', bl: '#F1F5F9',
  text: '#0F172A', sub: '#64748B', muted: '#94A3B8',
  // 강조색은 앱 브랜드 토큰 (PW-1894) — 채움·테두리는 기본 버튼(.dp-btn--primary) 바탕, 글씨는 1on1 화면의 브랜드 글씨
  accent: 'var(--bg-brand-solid)', accentText: 'var(--text-brand-secondary)',
  green: '#22C55E', greenBg: '#F0FDF4',
  amber: '#F59E0B', amberBg: '#FFFBEB',
  red: '#DC2626', redBg: '#FEF2F2',
};


const DEFAULT_LABELS = {
  noPermission: '접근 권한이 없습니다.',
  backToPlans: '플랜 선택으로',
  pageTitle: '결제',

  successTitleRenewal: '구독이 재활성화되었습니다',
  successTitleNew: '구독이 시작되었습니다',
  successSummary: (planLabel, seats, total) => `${planLabel} · ${seatNum(seats)}좌석 · ${won(total)} 결제 완료`,
  successReconciled: ' · 결제되지 않은 청구서 결제 완료 · 오늘이 새 청구일입니다',
  successReceiptNote: '영수증(카드매출전표)은 결제 완료 후 청구 내역에서 다운로드할 수 있습니다.',
  successGoOverview: '구독 현황으로',
  // 이용 정지에서 결제했을 때 제목 아래 한 줄 (pivit-work PW-2549 · screen-billing-checkout «성공 화면» 행)
  successResumed: (date) => `서비스 이용이 다시 열렸습니다 · 오늘(${date})이 새 청구일입니다`,

  orderSummary: '주문 요약',
  seatPriceLine: (planLabel, unitPrice) => `${planLabel} · 좌석당 ${won(unitPrice)} / 월`,
  registeredSeats: (n) => `등록 구성원 ${seatNum(n)}좌석`,
  // 새 결제 좌석 스테퍼 (pivit-work PW-3731 · checkout §2 «결제 좌석 수» · §4 [카드 등록·결제]) — Monthly 는 월간 새 결제
  seatDecreaseAria: '좌석 감소',
  seatIncreaseAria: '좌석 증가',
  seatPickAria: '결제 좌석 수',
  seatPickUnit: '좌석',
  seatFloorNote: (n) => `등록 좌석 ${seatNum(n)}석 아래로는 고를 수 없습니다`,
  seatPickHint: '고른 좌석 수만큼 연간 결제합니다 · 남는 좌석은 빈 자리로 두고 새 입사자가 추가 결제 없이 씁니다',
  seatPickHintMonthly: '고른 좌석 수만큼 첫 달 요금을 결제합니다 · 첫 결제 주기에는 이 인원까지 추가 결제가 없고, 다음 결제부터는 결제일 인원으로 다시 셉니다',
  seatAdjusted: (n) => `등록 좌석이 ${seatNum(n)}석으로 늘어 좌석 수를 맞췄습니다`,
  subtotal: '소계',
  vat: (rate) => `부가세 (${Math.round(rate * 100)}%)`,
  payNow: '지금 결제',
  // 주기 글자를 앞에 둔다(pivit-work PW-3295 · TC-BILL-330 «주기 «연간»»)
  intervalNoteAnnual: '연간 결제: 1년분을 선결제하며, 다음 갱신일에 자동 결제됩니다.',
  intervalNoteMonthly: '월간 결제: 1개월분을 선결제하며, 다음 청구일부터 매월 자동 결제됩니다.',
  seatBasisNote: '금액은 결제일 기준 활성 좌석 수로 산정됩니다.',
  // 새 결제 — 고른 좌석 n. min 은 협의 견적의 약정 최소 좌석(없으면 null)
  seatBasisPickAnnual: (n, min) => `금액은 고른 좌석 ${seatNum(n)}석으로 산정됩니다. 갱신 때는 갱신일 등록 좌석으로 다시 ${min == null ? '셉니다.' : `세되, 약정 최소 좌석(${seatNum(min)}명) 아래로는 내려가지 않습니다.`}`,
  seatBasisPickMonthly: (n, min) => `금액은 고른 좌석 ${seatNum(n)}석으로 산정됩니다. 다음 결제부터는 결제일 등록 좌석으로 다시 ${min == null ? '셉니다.' : `세되, 약정 최소 좌석(${seatNum(min)}명) 아래로는 내려가지 않습니다.`}`,

  billingInfo: '청구 정보',
  billingInfoDisplay: (companyName, bizRegNo) => `${companyName} · ${bizRegNo}`,
  editProfile: '수정',
  billingInfoNeeded: '청구 정보가 필요합니다',
  goInputProfile: '입력하러 가기',

  payFailTitle: '결제하지 못했습니다', // TC-BILL-326 ④ (pivit-work PW-3295)

  refundAgreeIntro: '해지·환불 정책',
  refundAgreeSuffix: '에 동의합니다.',
  refundTermsAnnual: '연간 선결제는 중도 해지 시 사용분을 정가로 차감한 잔액만 환불됩니다(할인 회수).',
  refundTermsMonthly: '월간 구독은 중도 해지 시 잔여기간 환불이 없으며 기간말에 종료됩니다.',
  refundCoolingNote: '최초 결제 후 7일 이내·미사용 시 전액 환불(청약철회)됩니다.',
  viewFullPolicy: '전문 보기',

  // 결제 진행 단계 표시 (PW-2110) — 청구 정보 화면의 결제 진행 모드와 같은 부품·같은 이름
  checkoutSteps: ['플랜 선택', '청구 정보', '카드 등록·결제'],

  // 결제 버튼은 다음에 무엇이 일어나는지 말한다 (PW-2110 · screen-billing-checkout.policy.md §2) —
  // 쓸 카드가 없으면(또는 미납으로 카드를 바꾸러 왔으면) 카드 인증 창을 열고, 있으면 그 카드로 바로 결제한다.
  payProcessing: '카드 인증 창을 여는 중...',
  payProcessingSavedCard: '결제하는 중...',
  payConfirming: '결제 확인 중...',
  payRetry: '다시 시도',
  // 카드 자동결제 1회 상한 안내 (pivit-work PW-3259 · checkout policy «토스페이먼츠 1,000만 원 초과 안내» 행).
  // 결제대행사 이름을 쓰지 않는 규칙(PW-710)의 유일한 예외 — David 지시 문구 그대로다.
  cardLimitNote: '1,000만 원을 초과하는 상품/플랜의 경우 토스페이먼츠 결제창이 연동되지 않습니다.',
  cardLimitAmount: (total) => `지금 결제하실 금액은 ${won(total)}(부가세 포함)입니다.`,
  cardLimitContactSales: '결제 방법은 영업팀에 문의해 주세요.',
  cardLimitContactCta: '영업팀 문의',
  payBlockedOverLimit: '결제할 수 없습니다',
  // 회사 통장 송금 (pivit-work PW-3272 · checkout policy (결제수단) · (세금계산서) 행)
  payMethodsTitle: '결제 방법',
  cardLimitUsable: (names) => `쓰실 수 있는 결제 방법: ${names}`,
  cardLimitAnnualWire: '연간 결제로 바꾸시면 회사 통장 송금으로 결제하실 수 있습니다. 월간 결제는 영업팀에 문의해 주세요.',
  // 1,000만 원 초과 · 송금을 고를 수 있으면 맨 위 권하는 상자 + «권장» 딱지 (pivit-work PW-3632 · payment-methods §3-2 v1.12 — 좌석 추가 화면과 같은 모양)
  wireRecommended: '권장',
  overLimitTitle: '세금계산서를 받고 회사 통장으로 송금하시길 권합니다',
  overLimitWhy: '한 번에 결제되고 전자세금계산서가 나옵니다.',
  // 끼운 값 뒤 조사는 그 값의 끝소리로 고른다(«(으)로» — 받침 없는 주소에 «으로»가 붙지 않게)
  wireTaxLater: (email) => kp(`입금이 확인되면 ${email}(으)로 전자세금계산서를 보내 드립니다. 현금영수증은 발급되지 않습니다.`),
  wireTaxPrepay: (email) => kp(`청구서와 함께 ${email}(으)로 전자세금계산서를 보내 드립니다.`),
  wireEditEmail: '바꾸기',
  wireAutoStart: '송금하시면 보통 30분 안에 자동으로 확인되어 바로 시작됩니다.',
  wireAutoPlanChange: '송금하시면 보통 30분 안에 자동으로 확인되어 새 요금제로 바뀝니다.',
  wireAskPrepay: '돈을 보내기 전에 세금계산서가 필요하신가요?',
  wireAskPrepayCta: '영업팀 문의',
  wireCeoMissing: '세금계산서를 내려면 대표자 이름이 필요합니다.',
  wireCeoMissingCta: '청구 정보에서 입력',
  payCtaWire: (total, prepay) => `${prepay ? '청구서와 세금계산서 받기' : '청구서 받기'} · ${won(total)}`,
  payProcessingWire: '청구서를 만드는 중...',
  // 아래 문장은 기획 화면 billing-app.jsx CheckoutScreen 의 manualPay · depositPay 갈래 글자 그대로(3344~3455행)
  wireBillNotice: (renewDays) => `갱신일 ${renewDays}일 전에 청구서를 보내 드립니다.`,
  intervalNoteWire: (renewDays) => `1년분을 선결제하며, 갱신일 ${renewDays}일 전에 청구서를 보내 드립니다.`,
  seatBasisNoteWire: '금액은 청구서를 내기 전 구성원 수에 알려 주신 예상 증가 인원을 더해 산정하고, 낸 뒤에는 금액이 바뀌지 않습니다.',
  anchorNoteWire: (
    <>입금이 확인된 날이 <b style={{ color: T.text }}>청구 기준일</b>이 되며, 이후 매년 같은 날에 갱신됩니다(갱신 때마다 다시 결제).</>
  ),
  firstCycleNoteWire: (
    <>첫 결제 주기 안에 구성원을 추가하면 <b style={{ color: T.text }}>남은 기간분을 매월 한 번 모아 청구</b>합니다(일할 · 카드를 등록하시면 바로 결제). 2주기부터는 다음 청구일에 반영됩니다.</>
  ),
  termsChargeWire: (total, renewDays) => kp(`입금이 확인되면 ${won(total)}(으)로 이용이 시작되고, 자동으로 결제되지 않습니다. 갱신일 ${renewDays}일 전에 청구서를 보내 드립니다.`),
  termsChargePlanChangeWire: (total, date, renewDays) =>
    `입금이 확인되면 차액 ${won(total)}이 반영되고 새 요금제로 바뀝니다. 다음 청구일(${date})부터 새 요금제 금액으로 청구됩니다. 갱신일 ${renewDays}일 전에 청구서를 보내 드립니다.`,
  planChangeWireLead: (total) => `입금이 확인되면 차액 ${won(total)}이 반영되고 새 요금제로 바뀝니다. `,
  termsAmountWire: '매 결제 금액은 (청구서를 내기 전 구성원 수 + 알려 주신 예상 증가 인원) × 좌석 단가이고, 낸 뒤에는 금액이 바뀌지 않습니다.',
  termsFirstCycleWire: '첫 결제 주기 안에 구성원이 늘면 남은 기간분을 매월 한 번 모아 청구합니다(카드를 등록하시면 바로 결제).',
  termsNoticeWire: (renewDays) => `갱신 30일 전에 안내하고, ${renewDays}일 전에 청구서를 보내 드립니다.`,
  pendingDepositTitle: '입금을 기다리는 청구서가 있습니다',
  pendingDepositView: '입금 안내 보기',
  pendingDepositCancel: '입금 대기 취소',
  pendingDepositCancelTitle: '입금 대기를 취소할까요?',
  pendingDepositCancelBody: '이 계좌로는 더 입금하실 수 없습니다. 결제 화면에서 다른 방법을 고르실 수 있습니다.',
  pendingDepositCancelPrepay: '보내 드린 세금계산서는 취소되고 수정 세금계산서를 보내 드립니다. 송금하셨다면 취소하지 말고 기다려 주세요.',
  pendingDepositCancelPartial: (received) => `받은 ${won(received)}은 돌려 드립니다. 운영팀이 연락드리겠습니다.`,
  pendingDepositClose: '닫기',
  payCta: (total) => `카드 등록하고 ${won(total)} 결제하기`,
  payCtaSavedCard: (card, total) => `등록된 카드(${card.brand} •••• ${card.last4})로 ${won(total)} 결제하기`,
  cardWindowNote: '카드 인증 창이 열립니다. 인증을 마치면 이 화면으로 돌아와 바로 결제됩니다.',
  agreeRefundHint: '해지·환불 정책에 동의해 주세요',

  securityNote: '포트원 보안 결제 · 국내 카드 지원 · 카드 정보는 PALBIT에 저장되지 않습니다',

  overlayProcessing: '카드 인증 창을 여는 중...',
  overlayProcessingSavedCard: '결제하는 중...',
  overlayConfirming: '결제 확인 중... (구독 활성화까지 잠시 걸릴 수 있습니다)',
  // 카드 인증 창에서 돌아와 확인하는 중 — 카드 등록이 끝났다는 것을 먼저 알린다 (PW-2110)
  overlayConfirmingCardAdded: '카드가 등록되었습니다 · 결제를 확인하는 중... (구독 활성화까지 잠시 걸릴 수 있습니다)',

  // ── 협의 단가 (PW-344 ④) ────────────────────────────────
  negotiatedTag: '협의 단가 적용',
  negotiatedContract: (start, end, min, max, validUntil) =>
    `계약 기간 ${start} ~ ${end} · 계약 좌석 ${max == null ? `${seatNum(min)}명 이상` : `${seatNum(min)}~${seatNum(max)}명`} · 견적 유효기간 ${validUntil}`,
  negotiatedMinSeatsNote: (min) => `약정 최소 좌석 ${seatNum(min)}명 기준으로 청구됩니다.`,
  // PW-2473 — 계약 요약의 녹음 «좌석당 월 {n}시간». 요금제 기본값보다 크면 «계약으로 늘린 시간»을 덧붙인다.
  negotiatedRecording: (hours, extended) =>
    `녹음 좌석당 월 ${hours}시간${extended ? ' · 계약으로 늘린 시간' : ''}`,
  negotiatedOverageLine: (seats, unit) => `계약 범위 초과 ${seatNum(seats)}좌석 × ${won(unit)}`,
  // 계약에 넣은 Hey, PV (pivit-work PW-3786) — 계약 요약 한 줄 · 결제 금액의 좌석과 따로 한 줄
  negotiatedHeyPv: (monthly) => `Hey, PV 포함 · 월 ${won(monthly)}(부가세 별도)`,
  heyPvLine: (monthly, months) => `Hey, PV 월 ${won(monthly)}${months > 1 ? ` × ${months}개월` : ''}`,
  negotiatedSeatBasisNote: (min) =>
    `금액은 결제일 기준 활성 좌석 수로 산정하되, 약정 최소 좌석(${seatNum(min)}명) 아래로는 내려가지 않습니다.`,
  negotiatedSuccessNote: ' · 협의 단가 적용',
  // 베타 출시 혜택 (pivit-work PW-2360 · spec-billing §2.7.3-A 4 · screen-billing-checkout «(출시 혜택)» 행)
  launchBenefitTag: (until) => `베타 출시 혜택 · ${until}까지 월간도 연간 단가`,
  // 끝 구절 — 동의하지 않으면 이용 정지 (pivit-work PW-2549 · checkout «베타 출시 혜택 고지» 행)
  launchBenefitAfter: (price) => `그 뒤 좌석당 ${won(price)} / 월. 바뀌기 30일 전에 동의를 여쭙니다 · 동의하지 않으시면 혜택이 끝난 뒤 첫 결제일부터 이용이 정지됩니다(기록 보기 · 결제는 됩니다).`,
  unpaidBlockedTitle: '결제되지 않은 청구서가 있습니다',
  unpaidBlockedBody: '유료 요금제를 다시 쓰시려면 먼저 결제되지 않은 금액을 결제해 주세요. 결제한 뒤 플랜 화면에서 다시 고르실 수 있습니다.',
  unpaidBlockedPay: '미납 결제',
  unpaidBlockedBack: '플랜으로',
  quoteBlockedTitleExpired: '견적이 만료되었습니다',
  quoteBlockedTitleSuperseded: '견적이 변경되었습니다',
  quoteBlockedBodyExpired:
    '협의 단가 견적의 유효기간이 지났습니다. 영업팀에 문의해 새 견적을 받아 주세요.',
  quoteBlockedBodySuperseded:
    '영업팀이 새 조건으로 견적을 다시 발행했습니다. 새 조건을 확인한 뒤 결제해 주세요.',
  quoteBlockedCta: '플랜 화면으로',
  // 변경된 견적의 새 조건 요약 (screen-billing-checkout.policy.md 「견적 변경 재확인 카드」).
  quoteNewTermsTitle: '새 조건',
  quoteNewTerms: (seatPrice, min, max, validUntil) =>
    `좌석당 ${won(seatPrice)} / 월 · 계약 좌석 ${max == null ? `${seatNum(min)}명 이상` : `${seatNum(min)}~${seatNum(max)}명`} · 견적 유효기간 ${validUntil}`,
  quoteRetryWithNewTerms: '새 조건으로 다시 결제',
  quoteContactSales: '영업팀 문의',

  // ── 청구 기준일 (PW-324 · screen-billing-checkout §2) ──────
  anchorNoteMonthly: (date, day) => (
    <>오늘({date})이 <b style={{ color: T.text }}>청구 기준일</b>이 되며, 이후 매월 {day}일에 자동 결제됩니다.{day >= 29 ? ' 해당 일자가 없는 달은 말일에 청구합니다.' : ''}</>
  ),
  anchorNoteAnnual: (date, month, day) => (
    <>오늘({date})이 <b style={{ color: T.text }}>청구 기준일</b>이 되며, 이후 매년 {month}월 {day}일에 자동 결제됩니다.{day >= 29 ? ' 해당 일자가 없는 해는 말일에 청구합니다.' : ''}</>
  ),
  firstCycleNote: (day) => (
    <>첫 결제 후 {day}일까지 구성원을 추가하면 <b style={{ color: T.text }}>남은 기간분이 즉시 추가 청구</b>됩니다(일할). 2주기부터는 다음 청구일에 반영됩니다.</>
  ),
  firstCycleNotePick: (day, n) => (
    <>첫 결제 주기(다음 달 {day}일 전까지)에는 구성원 <b style={{ color: T.text }}>{seatNum(n)}명까지 추가 결제가 없고</b>, 넘는 인원만 남은 기간분이 즉시 추가 청구됩니다(일할). 2주기부터는 다음 청구일에 반영됩니다.</>
  ),

  // ── 결제 조건 요약 (법무 D2 · D25-8 · screen-billing-checkout §2) ──
  termsTitle: '요금·자동 갱신·해지·환불 요약',
  termsSubtitle: '이용약관 제8~10조의 중요한 내용입니다.',
  termsViewFull: '이용약관 전문 보기',
  termsChargeMonthly: (total, day) =>
    `오늘 ${won(total)}이 결제되고, 이후 매월 ${day}일에 자동 결제됩니다(그 날짜가 없는 달은 말일).`,
  termsChargeAnnual: (total, month, day) =>
    `오늘 ${won(total)}이 결제되고, 이후 매년 ${month}월 ${day}일에 자동 결제됩니다(그 날짜가 없는 해는 말일).`,
  termsAmount: '매 결제 금액은 결제일의 활성 구성원 수 × 좌석 단가입니다. 구성원이 늘면 금액이 늘어납니다.',
  termsAmountNegotiated: (min) =>
    `매 결제 금액은 결제일의 활성 구성원 수 × 좌석 단가입니다. 약정 최소 좌석(${seatNum(min)}명) 아래로는 내려가지 않습니다.`,
  termsAmountHeyPv: (monthly) => `Hey, PV 월 ${won(monthly)}(부가세 별도)은 좌석 수와 상관없이 매 결제에 더해집니다(연간은 12개월분).`,
  termsAmountPickAnnual: (n, min) => `오늘 금액은 고른 좌석 ${seatNum(n)}석 × 좌석 단가 × 12개월이고, 갱신 금액은 갱신일의 활성 구성원 수 × 좌석 단가입니다.${min == null ? '' : ` 약정 최소 좌석(${seatNum(min)}명) 아래로는 내려가지 않습니다.`}`,
  termsAmountPickMonthly: (n, min) => `오늘 금액은 고른 좌석 ${seatNum(n)}석 × 좌석 단가이고, 다음 결제부터는 결제일의 활성 구성원 수 × 좌석 단가입니다.${min == null ? '' : ` 약정 최소 좌석(${seatNum(min)}명) 아래로는 내려가지 않습니다.`}`,
  termsFirstCyclePick: (n) => `첫 결제 주기 안에는 구성원 ${seatNum(n)}명까지 추가 결제가 없고, 넘는 인원만 남은 기간만큼 바로 추가 결제됩니다.`,
  termsFirstCycle: '첫 결제 주기 안에 구성원이 늘면 남은 기간만큼 바로 추가 결제됩니다.',
  termsFirstCycleAnnual: '연간은 구매한 좌석을 계약 끝까지 유지합니다. 인원이 줄어도 금액은 줄지 않고, 좌석을 늘리려면 [좌석 추가]에서 신청한 달을 뺀 남은 달 몫을 한 번에 결제합니다.',
  termsCancel: '해지는 구독 현황에서 언제든 할 수 있고, 해지해도 이번 주기 끝까지 이용하신 뒤 무료 플랜으로 바뀝니다.',
  termsRefundMonthly: '월간 구독은 중도 해지 시 남은 기간을 환불하지 않습니다.',
  termsRefundAnnual: '연간 구독은 중도 해지 시 사용분을 정가로 차감한 잔액을 환불합니다.',
  termsRefundCooling: '첫 결제 후 7일 이내·미사용이면 전액 환불됩니다.',
  termsViewRefund: '해지·환불 정책 보기',
  termsNoticeMonthly: '매월 결제는 따로 미리 알리지 않고, 결제 직후 영수증을 메일로 보내 드립니다.',
  termsNoticeAnnual: '자동 갱신 30일 전에 한 번 메일로 미리 알려 드립니다.',

  // ── 요금제 변경 모드 (pivit-work PW-2475 · screen-billing-checkout §2 · spec-billing §3.1) ──
  // 이용 중 구독이 상위 요금제로 올릴 때 — 오늘은 남은 기간의 차액만, 청구 기준일·다음 청구일은 그대로.
  planChangeDiffLine: (fromLabel, toLabel, lastDay, days) => `${fromLabel} → ${toLabel} 차액 · 오늘 ~ ${lastDay} ${days}일분`,
  // 사 둔 패키지가 그날 끝나면 그 보유 단가도 뺀다(pivit-work PW-3295 · spec-billing §2.4-F ⑥) — 없으면 종전 글 그대로
  planChangeFormula: (seats, toUnit, fromUnit, months, days, periodDays, addonUnit) =>
    `${seatNum(seats)}좌석 × (${won(toUnit)} − ${won(fromUnit)}${addonUnit ? ` − ${won(addonUnit)}` : ''})${months > 1 ? ` × ${months}개월` : ''} × ${days}/${periodDays}`,
  planChangeCarryNote: (diff) => `오늘 결제 없음 · 차액 ${won(diff)}은 다음 청구일에 함께 청구됩니다`,
  planChangeNoneNote: '오늘 결제 없음 · 낼 차액이 없어 결제 없이 바뀝니다',
  planChangeNextMonthly: (date, seats, unit, day) => (
    <>다음 청구일({date})부터 {seatNum(seats)}좌석 × {won(unit)}로 자동 결제됩니다. 청구 기준일은 그대로 <b style={{ color: T.text }}>매월 {day}일</b>입니다.</>
  ),
  planChangeNextAnnual: (date, seats, unit, month, day) => (
    <>다음 청구일({date})부터 {seatNum(seats)}좌석 × {won(unit)}로 자동 결제됩니다. 청구 기준일은 그대로 <b style={{ color: T.text }}>매년 {month}월 {day}일</b>입니다.</>
  ),
  planChangeIntervalSwitch: (toAnnual) =>
    `청구 주기는 다음 청구일부터 ${toAnnual ? '연간' : '월간'}으로 바뀝니다. 오늘 차액은 지금 주기 기준입니다.`,
  termsChargePlanChangeMonthly: (total, date, day) =>
    total > 0
      ? `오늘 차액 ${won(total)}이 결제되고, 다음 청구일(${date})부터 매월 ${day}일에 새 요금제 금액으로 자동 결제됩니다(그 날짜가 없는 달은 말일).`
      : `오늘은 결제하지 않고, 다음 청구일(${date})부터 매월 ${day}일에 새 요금제 금액으로 자동 결제됩니다(그 날짜가 없는 달은 말일).`,
  termsChargePlanChangeAnnual: (total, date, month, day) =>
    total > 0
      ? `오늘 차액 ${won(total)}이 결제되고, 다음 청구일(${date})부터 매년 ${month}월 ${day}일에 새 요금제 금액으로 자동 결제됩니다(그 날짜가 없는 해는 말일).`
      : `오늘은 결제하지 않고, 다음 청구일(${date})부터 매년 ${month}월 ${day}일에 새 요금제 금액으로 자동 결제됩니다(그 날짜가 없는 해는 말일).`,
  payCtaPlanChangeNoCharge: '요금제 바꾸기',
  successTitlePlanChange: '요금제를 바꿨습니다',
  successSummaryPlanChange: (fromLabel, toLabel, total) => `${fromLabel} → ${toLabel} · 차액 ${won(total)} 결제 완료`,
  successSummaryPlanChangeCarry: (fromLabel, toLabel, diff) =>
    `${fromLabel} → ${toLabel} · 차액 ${won(diff)}은 다음 청구일에 함께 청구됩니다`,
  successSummaryPlanChangeNone: (fromLabel, toLabel) => `${fromLabel} → ${toLabel}`,
  successAnchorKeptMonthly: (day) => ` · 청구 기준일은 그대로 매월 ${day}일`,
  successAnchorKeptAnnual: (month, day) => ` · 청구 기준일은 그대로 매년 ${month}월 ${day}일`,

  // ── 연간 협의 계약 약정 동의 (PW-344 · screen-billing-checkout §2) ──
  commitmentAgree: (total, start, end) => (
    <><b>연간 약정 조건</b>에 동의합니다. 지금 <b>1년분 {won(total)}</b>을 선결제하며, 약정 기간은 <b>{start} ~ {end}</b> 입니다. 중도 해지 시 사용분을 <b>정가로 차감</b>한 잔액만 환불됩니다(할인 회수).</>
  ),
  agreeCommitmentHint: '연간 약정 조건에 동의해 주세요',
};

function mergeLabels(provided) {
  if (!provided) return DEFAULT_LABELS;
  return { ...DEFAULT_LABELS, ...provided };
}

/** 이름 / 값 한 줄 — 주문 요약 금액 줄. `strong` 은 «지금 결제» 합계 줄. */
function Row({ label, value, strong }) {
  return (
    <div style={strong ? ROW_STRONG_STYLE : ROW_STYLE}>
      <span style={{ minWidth: 0 }}>{label}</span><span style={ROW_VALUE_STYLE}>{value}</span>
    </div>
  );
}

const ROW_STYLE = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  gap: 'var(--spacing-lg)',
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 'var(--line-height-text-sm)',
  fontWeight: 500,
  color: 'var(--text-secondary)',
};
const ROW_VALUE_STYLE = { flex: 'none', color: 'var(--text-primary)' };
// 좌석 스테퍼 — 요금제 화면 «결제 좌석 수» 판(BillingPlansCanvas SEAT_INPUT_STYLE · SEAT_UNIT_STYLE)과 같은 값
const SEAT_PICK_INPUT_STYLE = { width: 'calc(10ch + 60px)' /* 좌석 칸 기술 한도 10자리 + 칸 안 위아래 화살표까지 잘리지 않게 (pivit-work PW-3632) */, textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 600 };
const SEAT_PICK_UNIT_STYLE = { fontSize: 'var(--font-size-text-sm)', color: 'var(--text-secondary)', fontWeight: 600 };
const ROW_STRONG_STYLE = {
  ...ROW_STYLE,
  fontSize: 'var(--font-size-text-md)',
  lineHeight: 'var(--line-height-text-md)',
  fontWeight: 700,
  color: 'var(--text-primary)',
};

export default function BillingCheckoutCanvas({
  /** 결제 단계 표시 줄 끝 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  stepsHelp,
  /**
   * 가격이 정해지기 전이라 새 결제를 막을 때 그 이유 글 (pivit-work PW-3291). 있으면 [결제하기]를 끄고 마우스를 올리면 띄운다.
   * 밀린 요금을 내는 재진입 결제에서는 앱이 넘기지 않는다.
   */
  newPaymentBlockedHint = null,
  /**
   * 새 결제(연간 · 월간)의 좌석 스테퍼 (pivit-work PW-3731 · spec-billing §2.2-C · checkout §2 «결제 좌석 수» 행).
   * `{ value, min, max, onChange(n), pending, adjustedNote }` — 있으면 «등록 구성원 N좌석» 대신 − N + 를 그린다.
   * `pending` 이면 고른 좌석의 금액을 서버에서 다시 받는 중이라 결제 버튼을 끈다. `adjustedNote` 는 등록 좌석이 늘어
   * 좌석을 올렸을 때의 안내 한 줄. 요금제 변경 · 미납 재결제 · 좌석 추가 모드에서는 앱이 넘기지 않는다(PW-1102 그대로).
   */
  seatPick = null,
  order = { planCode: 'growth', planLabel: 'Growth', unitPrice: 15000, interval: 'monthly', seatCount: 1 },
  profile = null,
  amounts = null,
  vatRate = 0.1,
  isRenewal = false,
  /** 미납이 남은 해지 회사 (pivit-work PW-2526) — 결제 UI 대신 미납 안내 카드. 견적 막힘보다 앞선다. */
  unpaidBlocked = false,
  onPayUnpaid,
  payState = 'idle',
  failReason = '',
  /**
   * 결제에 쓸 등록 카드 `{ brand, last4 }` 또는 `null` (PW-2110). 있으면 카드 인증 창 없이 그 카드로
   * 결제한다는 버튼을 세운다. 쓸 카드가 없거나 미납으로 카드를 바꾸러 왔으면 앱이 `null` 을 넘긴다
   * — 그 판정은 앱의 결제 실행(runPay)과 같은 것이어야 한다.
   */
  savedCard = null,
  /** 카드 인증 창에서 막 돌아와 결제를 확인하는 중이다 — 확인 중 문구가 「카드가 등록되었습니다」로 시작한다. */
  returnedFromCardWindow = false,
  /**
   * 동의 체크 값 `{ refund, commitment }` 을 앱이 들 때 넘긴다(pivit-work PW-3895). 카드 인증 창에서 돌아와 화면이
   * 새로 그려져도 같은 결제의 동의를 잇기 위해서다 — 체크를 누르면 `onAgreeChange(새 값)` 을 부른다.
   * 넘기지 않으면 지금처럼 부품 안에서 들고 꺼진 채 시작한다.
   */
  agree: agreeProp = null,
  onAgreeChange,
  /**
   * 약정 동의를 여러 칸으로 받을 때 — `[{ key, checked, onChange(checked), label, note }]` (pivit-work PW-4399 · 2년 계약은 두 칸).
   * 넘기면 «연간 약정 조건» 한 칸 자리에 같은 줄을 칸마다 그리고, 모두 켜야 결제 버튼이 켜진다. 값은 앱이 든다.
   */
  commitmentRows = null,
  canEdit = true,
  labels: providedLabels,
  /**
   * 협의 단가 견적 (PW-344 ④). `?quote={id}` 로 진입했을 때 **서버가 재검증한 결과**를
   * 그대로 받는다 — 화면이 유효성을 판단하지 않는다.
   *
   * `{ quoteId, seatPrice, listPriceRef, overageSeatPrice, billingInterval,
   *    minSeats, maxSeats, contractStart, contractEnd, validUntil,
   *    blocked: null | 'expired' | 'superseded' | 'unavailable',
   *    replacement?: { seatPrice, minSeats, maxSeats, validUntil } | null }`
   *
   * `blocked === 'superseded'` 이고 `replacement`(지금 유효한 새 견적)가 있으면 새 조건을
   * 요약하고 [새 조건으로 다시 결제] 를 세운다 — 옛 단가로는 결제하지 않는다.
   * `unavailable`(철회 등)은 만료와 같은 안내를 쓴다.
   */
  quote = null,
  /** [새 조건으로 다시 결제] — 변경된 견적의 새 견적으로 결제를 다시 시작한다. */
  onRetryWithNewQuote,
  /** [영업팀 문의] — 만료·변경 카드 · 1,000만 원 초과 안내에서 영업 문의로 보낸다. */
  onContactSales,
  /**
   * 카드 자동결제 1회 상한(부가세 포함 · pivit-work PW-3259) — 서버 결제 세션 값. 주면 결제 버튼 바로 위에 안내 상자를 늘
   * 그리고, 지금 결제 금액이 이 값을 «초과»하면 빨간 톤 + 금액 · 영업팀 문의로 바꾸고 결제 버튼을 끈다. 정각은 결제된다.
   */
  cardPayLimit = null,
  /**
   * 청구 기준일 미리보기 — 서버 결제 세션 값 `{ chargeDate: 'YYYY-MM-DD', anchorDay, firstCycle }`.
   * 없으면 기준일 문장을 그리지 않는다(화면이 브라우저 시계로 따로 세지 않는다).
   */
  anchor = null,
  onPay,
  /**
   * 결제 조건 요약의 [이용약관 전문 보기] — 게시된 이용약관을 새 탭으로 연다. 게시 주소가
   * 정해지기 전에는 넘기지 않는다: 빈 링크를 두지 않는다(screen-billing-checkout §7).
   */
  onViewTerms,
  onEditProfile,
  onBackToPlans,
  onViewRefundPolicy,
  onSuccessGoOverview,
  /**
   * 베타 출시 혜택 단가로 계산된 주문 `{ until: 'YYYY-MM-DD', monthlyListPrice }` (pivit-work PW-2360). 서버 체크아웃
   * 세션이 정한 값만 넘긴다 — 있으면 좌석 단가 줄 아래 혜택 기간과 그 뒤 단가·동의 절차를 미리 알린다.
   */
  launchBenefit = null,
  /**
   * 이용 정지에서 결제했다 (pivit-work PW-2549) — 결제가 끝나면 앱이 `{ date: 'YYYY-MM-DD' }`(결제한 날 = 새 청구일)를 넘긴다.
   * 성공 화면 요약 아래 «서비스 이용이 다시 열렸습니다 · 오늘({결제일})이 새 청구일입니다» 한 줄을 붙인다.
   */
  resumedFromSuspension = null,
  /**
   * 요금제 변경 모드 (pivit-work PW-2475 · screen-billing-checkout §1·§2). 이용 중 구독이 상위 요금제로 올릴 때
   * **서버 체크아웃 세션이 정한 값만** 넘긴다 — 화면이 차액·일수를 따로 세지 않는다.
   * `{ kind: 'charge'|'carry'|'none', fromPlanLabel, fromUnitPrice, toUnitPrice, seats, months,
   *    remainingDays, periodDays, diffSubtotal, lastDay, nextBillingDate: 'YYYY-MM-DD', anchorDay,
   *    nextInterval: 'monthly'|'annual', intervalSwitch: boolean, nextUnitPrice, firstCycle,
   *    nextSeats?, paidSeats? }` — `paidSeats` 는 첫 주기에 이미 낸 좌석이 쓰는 중보다 많을 때만(PW-3731).
   * 있으면 금액(`amounts`)은 오늘 결제할 차액이고, «오늘이 청구 기준일» 안내 대신 다음 청구 안내를 그린다.
   */
  planChange = null,
  /**
   * 결제 방법 고르기 (pivit-work PW-3272 · checkout policy «결제 방법» 행) — 앱이 열린 방법과 막힌 이유를 정해 넘긴다.
   * `{ methods: [{ code: 'card'|'wire', label, desc, blockedReason: string|null }], selected, onSelect(code) }`.
   * 두 줄 이상이면 동의 판과 버튼 사이에 판 하나를 그린다. 없으면(카드만 열림) 지금 화면 그대로다.
   */
  payMethods = null,
  /**
   * 회사 통장 송금 안내 값 `{ prepay, email, ceoMissing }` (PW-3272 · checkout policy «세금계산서 안내» · «대표자 없음» 행).
   * 문장은 labels 가 만든다 — wireTaxLater(email) · wireTaxPrepay(email) · wireAutoStart · wireAutoPlanChange · wireAskPrepay · wireCeoMissing.
   */
  wire = null,
  /** 세금계산서 받을 이메일 [바꾸기] · 대표자 [청구 정보에서 입력] — 청구 정보(결제 진행 모드)로 */
  onEditTaxEmail,
  /** «돈을 보내기 전에 세금계산서가 필요하신가요?» [영업팀 문의] — 관심 기능 «계좌 송금 · 세금계산서»가 골라진 채 */
  onAskPrepay,
  /** 실패 안내 버튼 `{ label, onClick }` — 카드 한도 초과 거절의 [회사 통장 송금으로 바꾸기] (PW-3272) */
  failAction = null,
  /**
   * 입금을 기다리는 청구서가 있음 (PW-3272 · checkout policy 엣지 258행) — 결제 UI 대신 안내 판.
   * `{ prepay, receivedAmount, cancelBusy, cancelable? }` + onViewDeposit · onCancelDeposit(약속을 돌려주면 끝난 뒤 창을 닫는다)
   */
  pendingDeposit = null,
  onViewDeposit,
  onCancelDeposit,
  /**
   * 운영자가 낸 계약 고객사 청구서가 입금을 기다린다 (pivit-work PW-4219) — 막지 않고 맨 위 한 줄로 알린다. 회사 통장 송금을 고르면
   * 새 청구서를 만들지 않고 그 청구서의 입금 안내로 간다(동의를 기다리지 않는다). `{ note, viewLabel, onView }`
   */
  contractInvoice = null,
  /** 좌석에 세지 않는 계정 안내 한 줄 — 주문 요약 좌석 줄 아래 (pivit-work PW-4219). */
  seatFreeNote = null,
}) {
  const labels = mergeLabels(providedLabels);
  const [confirmCancelDeposit, setConfirmCancelDeposit] = useState(false);

  const [ownAgreeRefund, setOwnAgreeRefund] = useState(false);
  const [ownAgreeCommitment, setOwnAgreeCommitment] = useState(false);
  const agreeRefund = agreeProp ? Boolean(agreeProp.refund) : ownAgreeRefund;
  const agreeCommitment = commitmentRows
    ? commitmentRows.every((row) => row.checked)
    : agreeProp ? Boolean(agreeProp.commitment) : ownAgreeCommitment;
  const setAgreeRefund = (v) => (agreeProp
    ? onAgreeChange?.({ refund: v, commitment: agreeCommitment })
    : setOwnAgreeRefund(v));
  const setAgreeCommitment = (v) => (agreeProp
    ? onAgreeChange?.({ refund: agreeRefund, commitment: v })
    : setOwnAgreeCommitment(v));
  const refundId = useId();
  const commitmentId = useId();

  // 협의 단가 모드 (PW-344 ④). `blocked` 는 **서버 재검증 결과**다 — 화면이 유효기간을
  // 다시 계산하지 않는다(판정을 두 벌 두면 한쪽만 느슨해진다).
  const quoteBlocked = quote ? quote.blocked ?? null : null;
  const quoteOk = Boolean(quote) && !quoteBlocked;
  // 요금제 변경 모드에서 오늘 결제가 없으면(₩1,000 미만 · 차액 없음) 카드도 안 쓴다 (PW-2475)
  const planChangeNoCharge = Boolean(planChange) && planChange.kind !== 'charge';
  // 결제 버튼이 카드 인증 창을 여는가 (PW-2110) — 쓸 등록 카드가 없으면 연다
  const opensCardWindow = !savedCard && !planChangeNoCharge;
  const [, nextMonth, nextDate] = planChange
    ? planChange.nextBillingDate.split('-').map(Number)
    : [0, 0, 0];
  const nextAnnual = planChange ? planChange.nextInterval === 'annual' : false;

  // 협의 단가 모드에서는 플랜·주기·단가·좌석 범위가 견적에서 확정돼 온다. 화면에서 바꿀
  // 수 있는 값은 없다.
  const minSeats = quoteOk ? quote.minSeats : 1;
  const pickMinSeats = quoteOk ? minSeats : null;

  // 좌석 수 = 결제 시점의 등록 좌석(재직 구성원) 수 — **이 화면에서 고르지 않는다** (PW-1102 ·
  // spec-billing.md §2.2). 좌석 칸이 있으면 화면 합계와 실제 청구(등록 좌석 기준)가 갈린다.
  // 예상 비용 미리보기는 BillingPlansCanvas 의 좌석 칸 몫이다.
  const seatCount = order.seatCount || 0;

  const hasProfile = !!profile && !!profile.bizRegNo;

  // 단가는 협의 단가가 정가를 대체한다(`pricing-policy.md §8.2` 단가 결정 순서).
  const unitPrice = quoteOk ? quote.seatPrice : order.unitPrice;
  const overageUnit = quoteOk ? (quote.overageSeatPrice ?? quote.seatPrice) : unitPrice;
  // 청구 좌석은 하한을 밑돌지 않고, 상한 초과분은 초과 단가로 별도 라인이 된다.
  const billedSeats = quoteOk ? Math.max(seatCount, minSeats) : seatCount;
  const baseSeats =
    quoteOk && quote.maxSeats != null ? Math.min(billedSeats, quote.maxSeats) : billedSeats;
  const overSeats = billedSeats - baseSeats;
  const showStrike =
    quoteOk && quote.listPriceRef != null && quote.seatPrice < quote.listPriceRef;

  // 🔴 금액: **서버 재계산값(`amounts`) 이 언제나 우선**이다. 아래 계산은 서버 응답이
  // 아직 없을 때의 미리보기일 뿐이며, 협의 단가에서도 그 규약은 같다.
  // 계약에 넣은 Hey, PV — 좌석 수와 상관없이 회사당 하나 · 좌석과 같은 청구주기(연간이면 × 12) (pivit-work PW-3786)
  const heyPvMonthly = quoteOk && quote.heyPvMonthlyPrice > 0 ? quote.heyPvMonthlyPrice : 0;
  const heyPvMonths = quoteOk && quote.billingInterval === 'annual' ? (quote.periodMonths ?? 12) : 1;
  const subtotal = amounts
    ? amounts.subtotal
    : baseSeats * unitPrice + overSeats * overageUnit + heyPvMonthly * heyPvMonths;
  const vat = amounts ? amounts.vat : Math.round(subtotal * vatRate);
  const total = amounts ? amounts.total : subtotal + vat;

  const billInterval = quoteOk ? quote.billingInterval : order.interval;
  const annual = billInterval === 'annual';
  // 연간 협의 계약은 해지·환불 동의와 따로 약정 동의를 받는다 (PW-344).
  const needCommitment = quoteOk && annual;
  // 약관 요약 · 동의 글의 주기 (pivit-work PW-3295 · checkout.policy «같은 값(청구 주기)에서 그린다 · 월간 문구가 섞여 나오지 않는다»).
  // 요금제 변경 모드는 첫 줄이 다음 청구 주기(nextAnnual)로 «매년/매월»을 말하므로 환불 · 갱신 안내 · 동의 글도 같은 값을 쓴다.
  const termsAnnual = planChange ? nextAnnual : annual;
  const [, anchorMonth, anchorDate] = anchor
    ? anchor.chargeDate.split('-').map(Number)
    : [0, 0, 0];

  const busy = payState === 'processing' || payState === 'confirming';
  // 결제 방법 (pivit-work PW-3272 · checkout policy «결제 방법» 행). 앱이 열린 방법 · 막힌 이유를 정해 넘긴다 — 두 줄 이상일 때만 판을 그린다.
  const methodList = payMethods?.methods ?? [];
  const showMethods = methodList.length > 1;
  const usableMethods = methodList.filter((m) => !m.blockedReason);
  const pickedMethod = showMethods
    ? (usableMethods.find((m) => m.code === payMethods.selected) ?? usableMethods[0] ?? null)
    : null;
  const wirePicked = pickedMethod?.code === 'wire';
  const wireCeoMissing = wirePicked && Boolean(wire?.ceoMissing);
  // 갱신 청구서를 내는 때 — 연간 14일 전 · 먼저 발행을 켠 회사는 7일 전(계약서에 지급일을 적었으면 14일 전 · 정본 §5-3 «갱신»)
  const renewDays = wire?.prepay && !wire?.contractDates ? 7 : 14;
  // 상한을 넘으면 결제창을 열지 않는다. 고를 수 있는 다른 방법(회사 통장 송금)이 있으면 그 방법으로는 결제한다(PW-3272).
  const overCardLimit = cardPayLimit != null && total > cardPayLimit;
  const noPayableMethod = overCardLimit && !(pickedMethod && pickedMethod.code !== 'card');
  // 카드 1회 상한을 넘고 회사 통장 송금을 고를 수 있으면 송금을 권한다(payment-methods §3-2 v1.12 · 연간만 — 월간은 송금이 회색이라 안 선다)
  const recommendWire = overCardLimit && methodList.some((m) => m.code === 'wire' && !m.blockedReason);
  const blocked = !hasProfile || !agreeRefund || busy
    || (needCommitment && !agreeCommitment) || noPayableMethod || wireCeoMissing || Boolean(newPaymentBlockedHint)
    || Boolean(seatPick?.pending);
  const toInvoice = Boolean(contractInvoice) && wirePicked;
  // 동의와 상관없이 버튼이 꺼진 채인 이유 — 이때는 «동의해 주세요» 안내가 거짓 약속이 된다.
  const consentCannotUnlock = noPayableMethod || wireCeoMissing || Boolean(newPaymentBlockedHint) || toInvoice;
  // 카드 상한 안내 — 토스페이먼츠 결제창이 열리는 방법(카드)을 골랐을 때 · 초과면 어느 방법이든(checkout policy 72행)
  const showCardLimit = cardPayLimit != null && (!wirePicked || overCardLimit);

  if (!canEdit) {
    return <div style={{ fontFamily: T.font, padding: 40 }}>{labels.noPermission}</div>;
  }

  return (
    <BillingPage width={BILLING_PAGE_WIDTH.checkout}>
        <button type="button" onClick={onBackToPlans}
          style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: 'var(--text-secondary)',
            fontSize: 'var(--font-size-text-sm)', cursor: 'pointer', padding: 0 }}>{labels.backToPlans}</button>

        {/* 결제 진행 단계 표시 (PW-2110) — ③ 카드 등록·결제가 지금, 성공하면 세 단계 모두 완료.
            견적이 막힌 화면에는 두지 않는다(결제를 이어 갈 수 없다). */}
        {!(quoteBlocked && payState !== 'success') && !unpaidBlocked && (
          <BillingCheckoutSteps
            steps={labels.checkoutSteps}
            current={payState === 'success' ? labels.checkoutSteps.length : 2}
            help={stepsHelp}
          />
        )}

        <BillingPageHead title={labels.pageTitle} />

        {/* 견적이 막힌 상태 (PW-344 ④) — 만료·대체. **결제 UI 를 아예 그리지 않는다.**
            옛 단가로 결제할 수 있다고 읽히면 안 된다. */}
        {pendingDeposit && payState !== 'success' ? (
          /* 입금을 기다리는 청구서가 있음 — 결제 UI 대신 안내 (pivit-work PW-3272 · checkout policy 엣지 «입금 대기 청구서가 있는데 다시 들어옴») */
          <>
            <BillingNotice
              tone="info"
              icon={<InfoGlyph size={16} />}
              testId="billing-checkout-pending-deposit"
              role="status"
              title={labels.pendingDepositTitle}
              actions={(
                <>
                  <Button variant="primary" size="sm" onClick={onViewDeposit}>{labels.pendingDepositView}</Button>
                  {/* 갱신 · 좌석 추가 청구서는 취소할 수 없다 — 앱이 cancelable: false 를 넘기면 버튼을 그리지 않는다(pivit-work PW-3970) */}
                  {pendingDeposit.cancelable !== false && (
                    <Button variant="secondary" size="sm" onClick={() => setConfirmCancelDeposit(true)}
                      data-testid="billing-checkout-pending-cancel">
                      {labels.pendingDepositCancel}
                    </Button>
                  )}
                </>
              )}
            />
            {confirmCancelDeposit && (
              <ConfirmModal
                title={labels.pendingDepositCancelTitle}
                body={(
                  <NoticeLines lines={[
                    labels.pendingDepositCancelBody,
                    pendingDeposit.prepay && labels.pendingDepositCancelPrepay,
                    pendingDeposit.receivedAmount > 0 && labels.pendingDepositCancelPartial(pendingDeposit.receivedAmount),
                  ].filter(Boolean)} />
                )}
                confirmLabel={labels.pendingDepositCancel}
                cancelLabel={labels.pendingDepositClose}
                danger
                busy={Boolean(pendingDeposit.cancelBusy)}
                onCancel={() => { if (!pendingDeposit.cancelBusy) setConfirmCancelDeposit(false); }}
                onConfirm={async () => {
                  if (pendingDeposit.cancelBusy) return;
                  const ok = (await onCancelDeposit?.()) !== false;
                  if (ok) setConfirmCancelDeposit(false);
                }}
                testId="billing-checkout-pending-cancel-dialog"
              />
            )}
          </>
        ) : unpaidBlocked ? (
          <BillingNotice
            tone="warn"
            icon={<AlertTriangleGlyph size={16} />}
            testId="billing-checkout-unpaid"
            role="status"
            title={labels.unpaidBlockedTitle}
            lines={[labels.unpaidBlockedBody]}
            actions={(
              <>
                <Button variant="primary" onClick={onPayUnpaid}>{labels.unpaidBlockedPay}</Button>
                <Button variant="secondary" onClick={onBackToPlans}>{labels.unpaidBlockedBack}</Button>
              </>
            )}
          />
        ) : quoteBlocked && payState !== 'success' ? (
          <>
            <BillingNotice
              tone="warn"
              icon={<AlertTriangleGlyph size={16} />}
              title={quoteBlocked !== 'superseded'
                ? labels.quoteBlockedTitleExpired
                : labels.quoteBlockedTitleSuperseded}
              lines={[
                quoteBlocked !== 'superseded'
                  ? labels.quoteBlockedBodyExpired
                  : labels.quoteBlockedBodySuperseded,
                quoteBlocked === 'superseded' && quote.replacement && (
                  <span data-testid="checkout-quote-new-terms">
                    <strong style={{ color: 'var(--text-primary)' }}>{labels.quoteNewTermsTitle}</strong>{' '}
                    {labels.quoteNewTerms(
                      quote.replacement.seatPrice,
                      quote.replacement.minSeats,
                      quote.replacement.maxSeats,
                      quote.replacement.validUntil,
                    )}
                  </span>
                ),
              ]}
            />
            <div style={{ display: 'flex', gap: 'var(--spacing-md)', flexWrap: 'wrap' }}>
              {quoteBlocked === 'superseded' && quote.replacement && onRetryWithNewQuote && (
                <Button variant="primary" onClick={onRetryWithNewQuote}>{labels.quoteRetryWithNewTerms}</Button>
              )}
              {onContactSales && (
                <Button variant="secondary" onClick={onContactSales}>{labels.quoteContactSales}</Button>
              )}
              <Button variant="secondary" onClick={onBackToPlans}>{labels.quoteBlockedCta}</Button>
            </div>
          </>
        ) : payState === 'success' ? (
          <Panel>
            <div style={SUCCESS_STYLE}>
              <span aria-hidden="true" style={SUCCESS_MARK_STYLE}><CheckGlyph size={28} /></span>
              <div style={SUCCESS_TITLE_STYLE}>
                {isRenewal ? labels.successTitleRenewal
                  : planChange ? labels.successTitlePlanChange
                  : labels.successTitleNew}
              </div>
              <div style={{ fontSize: 'var(--font-size-text-sm)', color: 'var(--text-secondary)' }}>
                {planChange ? (
                  <>
                    {planChange.kind === 'charge'
                      ? labels.successSummaryPlanChange(planChange.fromPlanLabel, order.planLabel, total)
                      : planChange.kind === 'carry'
                        ? labels.successSummaryPlanChangeCarry(planChange.fromPlanLabel, order.planLabel, planChange.diffSubtotal)
                        : labels.successSummaryPlanChangeNone(planChange.fromPlanLabel, order.planLabel)}
                    {nextAnnual
                      ? labels.successAnchorKeptAnnual(nextMonth, nextDate)
                      : labels.successAnchorKeptMonthly(planChange.anchorDay)}
                  </>
                ) : labels.successSummary(order.planLabel, billedSeats, total)}
                {quoteOk && labels.negotiatedSuccessNote}
                {isRenewal && labels.successReconciled}
                {resumedFromSuspension && !isRenewal && (
                  <div data-testid="billing-checkout-resumed"
                    style={{ marginTop: 'var(--spacing-xs)', color: T.text, fontWeight: 700 }}>
                    {labels.successResumed(resumedFromSuspension.date)}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 'var(--font-size-text-sm)', color: 'var(--text-secondary)' }}>
                {labels.successReceiptNote}
              </div>
              <Button variant="primary" onClick={onSuccessGoOverview}>{labels.successGoOverview}</Button>
            </div>
          </Panel>
        ) : (
          <>
            {contractInvoice && (
              <BillingNotice
                tone="info"
                icon={<InfoGlyph size={16} />}
                testId="billing-checkout-contract-invoice"
                role="status"
                title={contractInvoice.note}
                actions={<Button variant="secondary" size="sm" onClick={contractInvoice.onView}>{contractInvoice.viewLabel}</Button>}
              />
            )}
            {/* ① 주문 — 주문 요약 + 청구 정보 두 구역 (pivit-work PW-3132) */}
            <Panel>
              <Panel.Section
                title={labels.orderSummary}
                actions={quoteOk ? <StatusBadge tone="accent" className="admin-pill">{labels.negotiatedTag}</StatusBadge> : null}
              >
              <Stack gap="md">
              {/* 계약 요약 — 견적에서 확정돼 오며 화면에서 바꿀 수 없다 (PW-344 ④). */}
              {quoteOk && (
                <NoticeLines
                  tone="muted"
                  lines={[
                    labels.negotiatedContract(
                      quote.contractStart, quote.contractEnd,
                      quote.minSeats, quote.maxSeats, quote.validUntil,
                    ),
                    quote.recordHoursPerSeat != null && labels.negotiatedRecording(
                      quote.recordHoursPerSeat,
                      quote.planRecordHoursPerSeat != null
                        && quote.recordHoursPerSeat > quote.planRecordHoursPerSeat,
                    ),
                    heyPvMonthly > 0 && labels.negotiatedHeyPv(heyPvMonthly),
                    // 결제 좌석 = 약정 최소일 때만(pivit-work PW-4022 · checkout 정책 §2 «약정 최소 좌석 고지» ⇒ 2026-12-19).
                    // 더 많이 결제하면 «N명 기준»이 금액과 어긋나 숨기고, 하한 안내는 산정 문장이 맡는다
                    quote.minSeats > 1 && billedSeats === quote.minSeats && labels.negotiatedMinSeatsNote(quote.minSeats),
                  ]}
                />
              )}
              {/* 결제 좌석 = 등록 좌석 — 읽기 전용 (PW-1102). 계약 좌석 범위는 위 계약 요약에 있다. */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--spacing-lg)', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 'var(--font-size-text-sm)', color: 'var(--text-secondary)' }}>
                  {/* 취소선은 참조 정가가 있고 **협의 단가가 그보다 쌀 때만** 쓴다 —
                      인상 계약에 「할인」을 붙이면 계약 조건을 잘못 말하는 것이다. */}
                  {showStrike && (
                    <span style={{ color: 'var(--text-tertiary)', textDecoration: 'line-through', marginRight: 'var(--spacing-xs)' }}>
                      {won(quote.listPriceRef)}
                    </span>
                  )}
                  {labels.seatPriceLine(order.planLabel, unitPrice)}
                </span>
                {seatPick ? (
                  /* 연간 새 결제 — 요금제 화면 «결제 좌석 수» 판과 같은 조절(공용 보조 버튼 작게 + tl-emp-input · pivit-work PW-3731) */
                  <div data-testid="checkout-seat-pick" style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
                    <Button variant="secondary" size="sm"
                      onClick={() => seatPick.onChange(seatPick.value - 1)}
                      disabled={busy || seatPick.value <= seatPick.min}
                      aria-label={labels.seatDecreaseAria}>−</Button>
                    <SeatCountInput
                      min={seatPick.min} max={seatPick.max} value={seatPick.value}
                      className="tl-emp-input"
                      aria-label={labels.seatPickAria}
                      data-testid="checkout-seat-pick-input"
                      onCommit={seatPick.onChange}
                      disabled={busy}
                      style={SEAT_PICK_INPUT_STYLE} />
                    <Button variant="secondary" size="sm"
                      onClick={() => seatPick.onChange(seatPick.value + 1)}
                      disabled={busy || seatPick.value >= seatPick.max}
                      aria-label={labels.seatIncreaseAria}>+</Button>
                    <span style={SEAT_PICK_UNIT_STYLE}>{countWord(labels.seatPickUnit, seatPick.value)}</span>
                  </div>
                ) : (
                <span data-testid="checkout-registered-seats"
                  style={{ fontSize: 'var(--font-size-text-sm)', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {labels.registeredSeats(seatCount)}
                </span>
                )}
              </div>
              {/* 좌석 스테퍼 아래 안내 — 읽을 설명이라 보조 글 색(흐린 회색 아님). 등록 좌석이 늘어 맞췄으면 그 줄이 먼저(경고 색) */}
              {seatPick && (
                <div data-testid="checkout-seat-pick-note" aria-live="polite"
                  style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xs)', fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)' }}>
                  {seatPick.adjustedNote && (
                    <span data-testid="checkout-seat-pick-adjusted" style={{ color: 'var(--text-warning-primary)' }}>
                      {seatPick.adjustedNote}
                    </span>
                  )}
                  <span>
                    {seatPick.value <= seatPick.min ? `${labels.seatFloorNote(seatPick.min)} · ` : ''}
                    {annual ? labels.seatPickHint : labels.seatPickHintMonthly}
                  </span>
                </div>
              )}
              {seatFreeNote && (
                <div data-testid="checkout-seat-free-note" style={{ fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)' }}>
                  {seatFreeNote}
                </div>
              )}
              {launchBenefit && (
                <div data-testid="checkout-launch-benefit"
                  style={{ fontSize: 12, color: T.accentText, fontWeight: 700 }}>
                  {labels.launchBenefitTag(launchBenefit.until)}
                  {/* 혜택 뒤 안내는 읽을 설명 — 플랜 카드의 같은 문장과 같은 설명 글 색(pivit-work PW-3302) */}
                  <div style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>{labels.launchBenefitAfter(launchBenefit.monthlyListPrice)}</div>
                </div>
              )}
              {/* 요금제 변경 차액 줄 (PW-2475 · screen-billing-checkout §2) — 아래 소계·부가세와 같은 Row,
                  산식 줄은 출시 혜택 안내와 같은 12px 보조 글씨 */}
              {planChange && (
                <div data-testid="checkout-plan-change-diff" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xs)' }}>
                  <Row
                    label={labels.planChangeDiffLine(planChange.fromPlanLabel, order.planLabel,
                      planChange.lastDay, planChange.remainingDays)}
                    value={won(planChange.diffSubtotal)}
                  />
                  <div style={{ fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)' }}>
                    {labels.planChangeFormula(planChange.seats, planChange.toUnitPrice,
                      planChange.fromUnitPrice, planChange.months,
                      planChange.remainingDays, planChange.periodDays, planChange.fromAddonUnitPrice ?? 0)}
                  </div>
                </div>
              )}
              {/* 계약 상한 초과분은 초과 단가로 별도 라인이 된다 — 차단이 아니라 과금이다
                  (spec-billing.md §2.6.5). 결제 버튼도 막지 않는다. */}
              {overSeats > 0 && (
                <Row
                  label={labels.negotiatedOverageLine(overSeats, overageUnit)}
                  value={won(overSeats * overageUnit)}
                />
              )}
              {/* 계약에 넣은 Hey, PV — 좌석 줄과 따로 한 줄 (pivit-work PW-3786 · spec-billing §2.6.3) */}
              {heyPvMonthly > 0 && (
                <div data-testid="checkout-hey-pv-line">
                  <Row
                    label={labels.heyPvLine(heyPvMonthly, heyPvMonths)}
                    value={won(heyPvMonthly * heyPvMonths)}
                  />
                </div>
              )}
              <Row label={labels.subtotal} value={won(subtotal)} />
              <Row label={labels.vat(vatRate)} value={won(vat)} />
              <div style={{ height: 1, background: 'var(--border-secondary)' }} />
              {/* 요금제 변경에서 오늘 결제가 없으면 「지금 결제」 줄 «대신» 안내를 그린다 (screen-billing-checkout §2) —
                  같은 굵은 합계 줄 자리·모양 */}
              {planChangeNoCharge ? (
                <div data-testid="checkout-plan-change-no-charge" style={ROW_STRONG_STYLE}>
                  {planChange.kind === 'carry'
                    ? labels.planChangeCarryNote(planChange.diffSubtotal)
                    : labels.planChangeNoneNote}
                </div>
              ) : (
                <Row label={labels.payNow} value={won(total)} strong />
              )}
              {planChange ? (
                <>
                  {/* 다음 청구 안내 — 청구 기준일은 바뀌지 않는다. «오늘이 청구 기준일» 안내는 그리지 않는다. */}
                  <NoticeLines
                    testId="checkout-plan-change-next"
                    lines={[
                      wirePicked && labels.planChangeWireLead(total),
                      nextAnnual
                        ? labels.planChangeNextAnnual(planChange.nextBillingDate, planChange.nextSeats ?? planChange.seats,
                          planChange.nextUnitPrice, nextMonth, nextDate)
                        : labels.planChangeNextMonthly(planChange.nextBillingDate, planChange.nextSeats ?? planChange.seats,
                          planChange.nextUnitPrice, planChange.anchorDay),
                      planChange.intervalSwitch && labels.planChangeIntervalSwitch(nextAnnual),
                      // 앱이 만든 안내 줄 — 워크 → 목표 + 워크 «세 기능은 그대로 · 목표 기능이 더해짐» · 끝나는 패키지 (pivit-work PW-3295)
                      ...(planChange.notes ?? []),
                    ]}
                  />
                  {planChange.firstCycle && (
                    <NoticeLines lines={[planChange.paidSeats
                      ? labels.termsFirstCyclePick(planChange.paidSeats)
                      : labels.firstCycleNote(planChange.anchorDay)]} />
                  )}
                </>
              ) : (
                <>
                  <NoticeLines
                    tone="muted"
                    lines={[(
                      <>
                        {wirePicked
                          ? labels.intervalNoteWire(renewDays)
                          : annual
                            ? labels.intervalNoteAnnual
                            : labels.intervalNoteMonthly}{' '}
                        {wirePicked
                          ? labels.seatBasisNoteWire
                          : seatPick
                          ? (annual ? labels.seatBasisPickAnnual : labels.seatBasisPickMonthly)(seatPick.value, pickMinSeats)
                          : quoteOk
                            ? labels.negotiatedSeatBasisNote(minSeats)
                            : labels.seatBasisNote}
                      </>
                    )]}
                  />
                  {/* 청구 기준일 — 첫 결제 성공일의 일자가 이후 청구 기준일이 된다 (PW-324). 회사 통장 송금은 «입금이 확인된 날»(PW-3272). */}
                  {wirePicked ? (
                    <NoticeLines testId="checkout-anchor-note" lines={[labels.anchorNoteWire]} />
                  ) : anchor && (
                    <NoticeLines
                      testId="checkout-anchor-note"
                      lines={[annual
                        ? labels.anchorNoteAnnual(anchor.chargeDate, anchorMonth, anchorDate)
                        : labels.anchorNoteMonthly(anchor.chargeDate, anchor.anchorDay)]}
                    />
                  )}
                  {/* 첫 주기 좌석 추가 = 즉시 일할 추가청구 (PW-324). 2주기 이후 재진입에는 없다.
                      연간(요금제 변경 모드 밖)은 첫 주기 일할을 하지 않는다 — 결제 조건 ③ 과 같은 갈래로 뺀다(pivit-work PW-3506 · checkout §2-F 2026-11-30). */}
                  {annual && !planChange ? null : wirePicked ? (
                    <NoticeLines lines={[labels.firstCycleNoteWire]} />
                  ) : anchor && anchor.firstCycle && (
                    <NoticeLines lines={[seatPick
                      ? labels.firstCycleNotePick(anchor.anchorDay, seatPick.value)
                      : labels.firstCycleNote(anchor.anchorDay)]} />
                  )}
                </>
              )}
              </Stack>
              </Panel.Section>

              {/* 청구 정보 */}
              {hasProfile ? (
                <Panel.Section
                  title={labels.billingInfo}
                  actions={<Button variant="secondary" size="sm" onClick={onEditProfile}>{labels.editProfile}</Button>}
                >
                  <div style={{ fontSize: 'var(--font-size-text-md)', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {labels.billingInfoDisplay(profile.companyName, profile.bizRegNo)}
                  </div>
                </Panel.Section>
              ) : (
                <Panel.Section>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-lg)', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 'var(--font-size-text-sm)', fontWeight: 700, color: 'var(--text-error-primary)' }}>{labels.billingInfoNeeded}</span>
                    <Button variant="danger" size="sm" onClick={onEditProfile}>{labels.goInputProfile}</Button>
                  </div>
                </Panel.Section>
              )}
            </Panel>

            {/* 실패 안내 */}
            {payState === 'fail' && (
              <BillingNotice
                tone="bad"
                icon={<AlertCircleGlyph size={16} />}
                title={labels.payFailTitle}
                lines={[failReason]}
                actions={failAction ? (
                  <Button variant="secondary" size="sm" onClick={failAction.onClick} data-testid="checkout-fail-action">
                    {failAction.label}
                  </Button>
                ) : undefined}
              />
            )}

            {/* ② 결제 조건 요약 (법무 D2 · D25-8) + 가는 선 + 동의. 요약은 고지이지 동의가 아니다 — 체크박스가 없고
                버튼도 막지 않는다. 금액·결제일은 주문 요약과 같은 값에서 그린다. */}
            <Panel>
              <Panel.Section
                title={labels.termsTitle}
                actions={onViewTerms ? (
                  <button type="button" onClick={onViewTerms}
                    style={{ background: 'none', border: 'none', color: T.accentText, fontWeight: 700,
                      fontSize: 12, cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>
                    {labels.termsViewFull}
                  </button>
                ) : null}
              >
              <Stack gap="md">
              <NoticeLines lines={[labels.termsSubtitle]} tone="muted" />
              <ul data-testid="checkout-terms-summary" style={TERMS_LIST_STYLE}>
                {/* 회사 통장 송금은 «자동 결제» 고지를 «청구서» 고지로 바꾼다 — ①②③⑥ (checkout policy «자동 갱신이 없는 방법의 고지» · PW-3272) */}
                {planChange ? (
                  <li>
                    {wirePicked
                      ? labels.termsChargePlanChangeWire(total, planChange.nextBillingDate, renewDays)
                      : nextAnnual
                        ? labels.termsChargePlanChangeAnnual(total, planChange.nextBillingDate, nextMonth, nextDate)
                        : labels.termsChargePlanChangeMonthly(total, planChange.nextBillingDate, planChange.anchorDay)}
                  </li>
                ) : wirePicked ? (
                  <li>{labels.termsChargeWire(total, renewDays)}</li>
                ) : anchor && (
                  <li>
                    {annual
                      ? labels.termsChargeAnnual(total, anchorMonth, anchorDate)
                      : labels.termsChargeMonthly(total, anchor.anchorDay)}
                  </li>
                )}
                <li>{wirePicked ? labels.termsAmountWire
                  : seatPick ? (annual ? labels.termsAmountPickAnnual : labels.termsAmountPickMonthly)(seatPick.value, pickMinSeats)
                  : quoteOk ? labels.termsAmountNegotiated(minSeats) : labels.termsAmount}
                  {/* 견적에 Hey, PV 가 있으면 ② 끝에 한 문장 (pivit-work PW-3786 · checkout policy §2 결제 조건 요약 ② · David 2026-12-12) */}
                  {heyPvMonthly > 0 && ` ${labels.termsAmountHeyPv(heyPvMonthly)}`}</li>
                {/* ③ 연간(요금제 변경 모드 밖)은 구매한 좌석 · [좌석 추가] 문장(pivit-work PW-3506 · checkout policy §2 요약 블록 ③ 2026-11-30) */}
                <li>{annual && !planChange ? labels.termsFirstCycleAnnual : wirePicked ? labels.termsFirstCycleWire
                  : seatPick ? labels.termsFirstCyclePick(seatPick.value)
                  : planChange?.paidSeats ? labels.termsFirstCyclePick(planChange.paidSeats) : labels.termsFirstCycle}</li>
                <li>{labels.termsCancel}</li>
                <li>
                  {termsAnnual ? labels.termsRefundAnnual : labels.termsRefundMonthly}{' '}
                  {labels.termsRefundCooling}{' '}
                  <button type="button" onClick={onViewRefundPolicy}
                    style={{ background: 'none', border: 'none', color: T.accentText, fontWeight: 700,
                      fontSize: 12, cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>
                    {labels.termsViewRefund}
                  </button>
                </li>
                <li>{wirePicked ? labels.termsNoticeWire(renewDays) : termsAnnual ? labels.termsNoticeAnnual : labels.termsNoticeMonthly}</li>
              </ul>
              </Stack>
              </Panel.Section>

            {/* 해지·환불 정책 동의 (결제 전 필수) — 요약 아래 가는 선 다음 */}
            {hasProfile && (
              <Panel.Section>
              <Stack gap="lg">
                {/* 공용 체크박스(영업 문의 「관심 기능」과 같은 네모). 글이 여러 줄이라 네모는 첫 줄에 맞추고
                    글은 htmlFor 로 이어 눌러도 켜지게 한다 */}
                <div style={AGREE_ROW_STYLE}>
                  <Checkbox id={refundId} checked={agreeRefund}
                    onChange={(e) => setAgreeRefund(e.target.checked)}
                    style={{ marginTop: 2 }} />
                  <label htmlFor={refundId} style={{ fontSize: 13, color: T.text, lineHeight: 1.6, cursor: 'pointer' }}>
                    <b>{labels.refundAgreeIntro}</b>{labels.refundAgreeSuffix}{' '}
                    {termsAnnual
                      ? labels.refundTermsAnnual
                      : labels.refundTermsMonthly}{' '}
                    {labels.refundCoolingNote}{' '}
                    <button type="button" onClick={onViewRefundPolicy}
                      style={{ background: 'none', border: 'none', color: T.accentText, fontWeight: 700,
                        fontSize: 13, cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>
                      {labels.viewFullPolicy}
                    </button>
                  </label>
                </div>

            {/* 연간 협의 계약 — 약정·선결제 동의 (PW-344). 해지·환불 동의와 따로 받는다. */}
            {needCommitment && commitmentRows && commitmentRows.map((row) => (
                <div key={row.key} style={AGREE_ROW_STYLE}>
                  <Checkbox id={`${commitmentId}-${row.key}`} checked={row.checked}
                    data-testid={`checkout-commitment-agree-${row.key}`}
                    onChange={(e) => row.onChange(e.target.checked)}
                    style={{ marginTop: 'var(--spacing-xxs)' }} />
                  <label htmlFor={`${commitmentId}-${row.key}`} style={{ fontSize: 13, color: T.text, lineHeight: 1.6, cursor: 'pointer' }}>
                    {row.label}
                    {row.note && (
                      <span style={{ display: 'block', fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)' }}>{row.note}</span>
                    )}
                  </label>
                </div>
            ))}
            {needCommitment && !commitmentRows && (
                <div style={AGREE_ROW_STYLE}>
                  <Checkbox id={commitmentId} checked={agreeCommitment}
                    data-testid="checkout-commitment-agree"
                    onChange={(e) => setAgreeCommitment(e.target.checked)}
                    style={{ marginTop: 2 }} />
                  <label htmlFor={commitmentId} style={{ fontSize: 13, color: T.text, lineHeight: 1.6, cursor: 'pointer' }}>
                    {labels.commitmentAgree(total, quote.contractStart, quote.contractEnd)}
                  </label>
                </div>
            )}
              </Stack>
              </Panel.Section>
            )}
            </Panel>

            {/* 결제 방법 (pivit-work PW-3272 · checkout policy «결제 방법» 행) — 동의 판과 안내 상자 사이 판 하나 · 라디오 줄.
                고를 수 없는 방법은 숨기지 않고 회색 + 이유 한 줄. 회사 통장 송금을 고르면 세금계산서 안내가 같은 판 아래 구역에 선다. */}
            {showMethods && (
              <Panel testId="checkout-pay-methods">
                <Panel.Section title={labels.payMethodsTitle}>
                  <Stack gap="md" role="radiogroup" aria-label={labels.payMethodsTitle}>
                    {recommendWire && (
                      <BillingNotice
                        tone="info"
                        icon={<InfoGlyph size={16} />}
                        testId="checkout-recommend-wire"
                        title={labels.overLimitTitle}
                        lines={[labels.overLimitWhy]}
                      />
                    )}
                    {methodList.map((m) => {
                      const off = Boolean(m.blockedReason);
                      const on = pickedMethod?.code === m.code;
                      return (
                        <div key={m.code} data-testid={`checkout-pay-method-${m.code}`} data-blocked={off ? 'true' : undefined}>
                          {/* 동그라미는 공용 Radio(브라우저 기본 파란 동그라미가 아니다 · PW-1936) — 줄 모양은 동의 줄과 같다 */}
                          <Radio name="checkout-pay-method" checked={on} disabled={off || busy}
                            onChange={() => payMethods.onSelect?.(m.code)}
                            style={{ ...AGREE_ROW_STYLE, cursor: off ? 'not-allowed' : 'pointer' }}
                            label={(
                              <span style={{ display: 'block', minWidth: 0 }}>
                                {recommendWire && m.code === 'wire' ? (
                                  // 이름 칸이 block 이라 딱지를 이름 옆 같은 줄에 두려고 한 줄로 묶는다 — 딱지는 좌석 추가 화면 «권장»과 같다
                                  <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-xs)' }}>
                                    <span style={METHOD_LABEL_STYLE}>{m.label}</span>
                                    <span style={{ display: 'inline-flex', lineHeight: 1 }}>
                                      <StatusBadge tone="success" className="admin-pill">{labels.wireRecommended}</StatusBadge>
                                    </span>
                                  </span>
                                ) : (
                                  <span style={off ? METHOD_LABEL_OFF_STYLE : METHOD_LABEL_STYLE}>{m.label}</span>
                                )}
                                <span style={off ? METHOD_DESC_OFF_STYLE : METHOD_DESC_STYLE}>{off ? m.blockedReason : m.desc}</span>
                              </span>
                            )} />
                        </div>
                      );
                    })}
                  </Stack>
                </Panel.Section>
                {wirePicked && wire && (
                  <Panel.Section testId="checkout-wire-notice">
                    <Stack gap="sm">
                      <div style={METHOD_NOTE_STYLE}>
                        {wire.prepay ? labels.wireTaxPrepay(wire.email) : labels.wireTaxLater(wire.email)}{' '}
                        <button type="button" onClick={onEditTaxEmail} style={INLINE_LINK_STYLE} data-testid="checkout-wire-edit-email">
                          {labels.wireEditEmail}
                        </button>
                      </div>
                      <div style={METHOD_NOTE_STYLE}>{planChange ? labels.wireAutoPlanChange : labels.wireAutoStart}</div>
                      {!wire.prepay && (
                        <div style={METHOD_NOTE_STYLE}>
                          {labels.wireAskPrepay}{' '}
                          <button type="button" onClick={onAskPrepay} style={INLINE_LINK_STYLE} data-testid="checkout-wire-ask-prepay">
                            {labels.wireAskPrepayCta}
                          </button>
                        </div>
                      )}
                      {wireCeoMissing && (
                        <div style={{ ...METHOD_NOTE_STYLE, color: 'var(--text-error-primary)' }} role="alert" data-testid="checkout-wire-ceo-missing">
                          {labels.wireCeoMissing}{' '}
                          <button type="button" onClick={onEditTaxEmail} style={INLINE_LINK_STYLE}>
                            {labels.wireCeoMissingCta}
                          </button>
                        </div>
                      )}
                    </Stack>
                  </Panel.Section>
                )}
              </Panel>
            )}

            {/* 결제 버튼 — 공용 주 버튼. 동의 전 꺼짐은 디자이너 꺼진 버튼(같은 초록 50%) (pivit-work PW-3132) */}
            <Stack gap="md">
            {/* 카드 1회 상한 안내 — 결제 버튼 바로 위 (pivit-work PW-3259). 넘으면 결제 실패 안내와 같은 빨간 띠.
                회사 통장 송금을 고르고 1,000만 원 이하면 토스페이먼츠 결제창을 쓰지 않아 그리지 않는다(PW-3272 · checkout policy 72행). */}
            {showCardLimit && (
              <BillingNotice
                tone={overCardLimit ? 'bad' : 'info'}
                icon={overCardLimit ? <AlertCircleGlyph size={16} /> : <InfoGlyph size={16} />}
                testId="checkout-card-limit"
                role={overCardLimit ? 'alert' : undefined}
                title={labels.cardLimitNote}
                lines={overCardLimit ? [
                  labels.cardLimitAmount(total),
                  usableMethods.some((m) => m.code !== 'card')
                    ? labels.cardLimitUsable(usableMethods.map((m) => m.label).join(' · '))
                    : (!annual && methodList.some((m) => m.code === 'wire'))
                      ? labels.cardLimitAnnualWire
                      : labels.cardLimitContactSales,
                ] : []}
                actions={noPayableMethod && onContactSales ? (
                  <Button variant="secondary" size="sm" onClick={onContactSales}
                    data-testid="checkout-card-limit-contact">
                    {labels.cardLimitContactCta}
                  </Button>
                ) : undefined}
              />
            )}
            {/* 가격 확정 전 새 결제 막기(pivit-work PW-3291) — 막을 때만 말풍선 두름을 씌운다. 평소 버튼 자리는 그대로 */}
            {(() => {
              const payButton = (
                <Button variant="primary" onClick={() => { if (toInvoice) contractInvoice.onView?.(); else if (!blocked) onPay?.(); }}
                  disabled={toInvoice ? busy : blocked}
                  data-testid="checkout-pay" style={{ width: '100%' }}>
                  {toInvoice && !busy ? contractInvoice.viewLabel
                    : noPayableMethod && !busy ? labels.payBlockedOverLimit
                    : wirePicked && payState === 'processing' ? labels.payProcessingWire
                    : wirePicked && payState !== 'fail' ? labels.payCtaWire(total, Boolean(wire?.prepay))
                    : payState === 'processing' ? (opensCardWindow ? labels.payProcessing : labels.payProcessingSavedCard)
                    : payState === 'confirming' ? labels.payConfirming
                    : payState === 'fail' ? labels.payRetry
                    : planChangeNoCharge ? labels.payCtaPlanChangeNoCharge
                    : opensCardWindow ? labels.payCta(total)
                    : labels.payCtaSavedCard(savedCard, total)}
                </Button>
              );
              return newPaymentBlockedHint && !toInvoice
                ? <Tooltip content={newPaymentBlockedHint} className="is-block">{payButton}</Tooltip>
                : payButton;
            })()}
            {/* 다음에 무엇이 일어나는지 (PW-2110) — 카드 인증 창은 페이지를 떠났다가 돌아온다 */}
            {opensCardWindow && !wirePicked && !consentCannotUnlock && (payState === 'idle' || payState === 'fail') && (
              <div data-testid="checkout-card-window-note" style={{ ...PAY_NOTE_STYLE, color: 'var(--text-secondary)' }}>
                {labels.cardWindowNote}
              </div>
            )}
            {/* 상한을 넘었거나 가격 확정 전이라 버튼이 꺼졌으면 동의해도 결제할 수 없다 — 풀어도 못 누르는 «동의해 주세요»는 숨긴다(pivit-work PW-3259) */}
            {hasProfile && !consentCannotUnlock && !agreeRefund && payState === 'idle' && (
              <div style={PAY_HINT_STYLE}>
                {labels.agreeRefundHint}
              </div>
            )}
            {hasProfile && !consentCannotUnlock && agreeRefund && needCommitment && !agreeCommitment && payState === 'idle' && (
              <div style={PAY_HINT_STYLE}>
                {labels.agreeCommitmentHint}
              </div>
            )}

            <div style={PAY_NOTE_STYLE}>
              {labels.securityNote}
            </div>
            </Stack>
          </>
        )}

        {/* 결제 진행 오버레이 (결제창 처리 / 서버 확정 대기) */}
        {busy && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div style={{ background: '#fff', borderRadius: 14, padding: '28px 36px',
              fontSize: 15, fontWeight: 700, color: T.text }}>
              <span className="dp-busy-inline">
                <Spinner size={16} />
                {payState === 'processing'
                  ? (wirePicked ? labels.payProcessingWire : opensCardWindow ? labels.overlayProcessing : labels.overlayProcessingSavedCard)
                  : returnedFromCardWindow ? labels.overlayConfirmingCardAdded : labels.overlayConfirming}
              </span>
            </div>
          </div>
        )}
    </BillingPage>
  );
}

/** 결제 완료 — 판 안 가운데 세로 줄. */
const SUCCESS_STYLE = { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 'var(--spacing-md)' };
/** 완료 표식 — 결제 단계 표시의 «지난 단계» 초록 원과 같은 색(BillingCheckoutSteps). */
const SUCCESS_MARK_STYLE = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 56,
  height: 56,
  borderRadius: '50%',
  background: 'var(--utility-green-50)',
  color: 'var(--utility-green-600)',
};
const SUCCESS_TITLE_STYLE = {
  fontSize: 'var(--font-size-display-xs)',
  fontWeight: 700,
  color: 'var(--text-primary)',
};
/** 약관 요약 목록 — 점 목록 · 12 보조 글. */
const TERMS_LIST_STYLE = {
  margin: 0,
  paddingLeft: 'var(--spacing-xl)',
  fontSize: 'var(--font-size-text-xs)',
  color: 'var(--text-secondary)',
  lineHeight: 1.7,
};
/** 동의 줄 — 네모 + 글. */
const AGREE_ROW_STYLE = { display: 'flex', gap: 'var(--spacing-md)', alignItems: 'flex-start' };
/** 결제 방법 라디오 줄 (PW-3272) — 동의 줄과 같은 줄 모양. 이름 14/700 · 설명 12 보조 글 · 막힌 줄은 꺼진 상태 회색. */
const METHOD_LABEL_STYLE = {
  display: 'block',
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 'var(--line-height-text-sm)',
  fontWeight: 700,
  color: 'var(--text-primary)',
};
const METHOD_LABEL_OFF_STYLE = { ...METHOD_LABEL_STYLE, color: 'var(--text-tertiary)' };
const METHOD_DESC_STYLE = {
  display: 'block',
  marginTop: 'var(--spacing-xxs)',
  fontSize: 'var(--font-size-text-xs)',
  lineHeight: 'var(--line-height-text-xs)',
  color: 'var(--text-secondary)',
};
/** 막힌 방법의 이유 한 줄 — 이름은 꺼진 상태라 흐리지만 이유는 꼭 읽을 글이라 `--text-secondary`(설명 줄과 같은 색). */
const METHOD_DESC_OFF_STYLE = METHOD_DESC_STYLE;
/** 세금계산서 안내 — 13 보조 글(꼭 읽을 글이라 흐린 회색이 아니다). */
const METHOD_NOTE_STYLE = {
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 'var(--line-height-text-sm)',
  color: 'var(--text-secondary)',
};
/** 글 사이 글자 단추 — 약관 [이용약관 전문 보기] 단추와 같은 모양(밑줄 · 강조색 · 굵게). */
const INLINE_LINK_STYLE = {
  background: 'none',
  border: 'none',
  color: T.accentText,
  fontWeight: 700,
  fontSize: 'inherit',
  cursor: 'pointer',
  padding: 0,
  textDecoration: 'underline',
};
/** 결제 버튼 아래 안내 — 가운데 12 글. */
const PAY_NOTE_STYLE = {
  textAlign: 'center',
  fontSize: 'var(--font-size-text-xs)',
  color: 'var(--text-secondary)',
};
/** 동의를 아직 안 했을 때 — 주황 안내(경고 글). */
const PAY_HINT_STYLE = { ...PAY_NOTE_STYLE, color: 'var(--text-warning-primary)' };
