import { countWord } from '../shared/labelText.jsx';
import { useId, useRef, useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import Button from '../shared/Button.jsx';
import LinkButton from './LinkButton.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import FormField from '../shared/FormField.jsx';
import TextArea from '../shared/TextArea.jsx';
import {
  AlertCircleGlyph,
  AlertTriangleGlyph,
  CheckCircleGlyph,
  ClockGlyph,
  InfoGlyph,
  LockGlyph,
} from '../shared/lineIcons.jsx';
import { NoticeLines, Panel } from '../frames/index.js';
import { BillingInlineNote, BillingNotice, BillingPage, BillingPageHead } from './kit/BillingSurface.jsx';
import { BILLING_PAGE_WIDTH } from './kit/billingPageWidth.js';
import { won, seatNum } from '../shared/money.js';
import { spanText } from '../shared/displayDay.js';

// ─────────────────────────────────────────────────────────────
// 결제·구독 — 구독 현황 (BillingOverviewCanvas)  /admin/billing
// pivit-specs 의 billing-overview.jsx 시안을 design-page 정본으로 포팅.
//
// 데이터·라벨·환불견적은 모두 props 로 받는다 (page wrapper 가 fetch·매핑·i18n·
// 서버 재계산을 소유).
//
// 모양 (pivit-work PW-3132 · 커트가 11-19 에 통과시킨 시안 admin-billing-designer-2026-11-19):
//   - 머리 `BillingPageHead` · 폭 `BILLING_PAGE_WIDTH.overview` · 왼쪽 시작
//   - 상태 띠는 `BillingNotice`(흰 띠 · 앞 아이콘 색으로 뜻) — 머리 / 설명 / 고치는 법 줄 나눔
//   - 요금제 · 좌석 · 애드온 · 다음 청구 · 결제수단 · 녹음 사용량 · 버튼 줄이 흰 판 하나(`Panel`) 안의 구역
//     (리소스 «팀 현황» — 한 대상 = 흰 판 하나). 전에는 판 다섯 장에 흩어졌고 녹음 사용량 · [결제수단 관리]는 판 밖에 있었다.
// ─────────────────────────────────────────────────────────────


/** 상태 딱지의 뜻 — 색은 공용 딱지 표(statusBadgeTones.js)가 정한다. 체험은 플랜 화면과 같은 브랜드(accent). */
const STATUS_TONE = {
  free: 'neutral',
  active: 'success',
  past_due: 'danger',
  canceled: 'neutral',
  trial: 'accent',
  usage_suspended: 'danger',
};

/**
 * 한 문단 글을 문장 경계(마침표·물음표 뒤 빈칸)에서만 나눈다 — 한 줄에 한 문장. 끝 문장이 «(데이터는 보존됩니다)» 같은
 * 괄호 덧붙임이어도 그 앞 마침표에서 나뉜다. 문장 사이 빈칸은 앞 줄 끝에 남겨 둔다 — 줄을 이어 읽으면(복사 · 화면 읽기
 * 프로그램 · 글자 시험) 원래 문단과 한 글자도 다르지 않다.
 */
const sentences = (text) =>
  typeof text === 'string'
    ? (text.match(/[^]*?(?:[.?!]\s+|$)/g) ?? []).filter((s) => s.trim() !== '')
    : [text];

const DEFAULT_LABELS = {
  viewOnly: '조회 전용',
  pageTitle: '결제·구독',
  pageSubtitle: '회사 구독 현황과 청구 정보를 관리합니다.',

  statusLabels: {
    free: '무료 플랜',
    active: '구독 중',
    past_due: '결제 실패',
    canceled: '구독 종료됨',
    trial: '체험 중',
    usage_suspended: '이용 정지',
  },

  // 체험 배너 (PW-1025 · screen-billing-overview.policy.md 「체험 안내 배너」)
  trialTitle: (source, planLabel, endDate, daysLeft) =>
    `${source === 'ops' ? '베타 무상 제공' : '무료 체험'} · ${planLabel} · ${endDate}까지`
    + (daysLeft <= 3 ? (daysLeft === 0 ? ' · 오늘 종료' : ` · D-${daysLeft}`) : ''),
  trialDesc: '종료일까지 결제하지 않으면 Free 로 바뀝니다(데이터는 보존됩니다).',
  trialOverCap: (cap) => `체험 좌석 상한(${seatNum(cap)}명)을 넘었습니다. 구성원 추가는 계속 가능합니다.`,
  trialNoPerm: '결제 권한이 없습니다. 결제 담당자(Owner·billing_admin)에게 문의하세요.',
  trialAction: '결제하고 계속 쓰기',
  trialSeatPrice: '체험 중 · 청구 없음',

  dunningTitle: '결제에 실패했습니다',
  dunningDesc: (graceUntil) =>
    `${graceUntil}까지 결제수단을 갱신하지 않으면 유료 기능이 잠금됩니다. (데이터는 보존됩니다)`,
  dunningNoPerm: '갱신 권한이 없습니다. 결제 담당자(Owner·billing_admin)에게 문의하세요.',
  dunningAction: '지금 갱신',
  // 미납 유예가 지나 유료 기능이 잠겼을 때(screen-billing-overview.policy.md §3 「유예 만료(잠금)」).
  lockedTitle: '유료 기능이 잠금되었습니다. 결제수단 갱신 필요',
  lockedDesc: '결제수단을 갱신해 결제가 되면 다시 쓸 수 있습니다. (데이터는 보존됩니다)',
  // 잠겨도 데이터는 내보낼 수 있다(같은 정책서 행 「데이터 export 링크는 유지」 · PW-1618).
  // 화살표는 문구가 아니라 아이콘으로 붙인다 — 번역 문구 끝의 기호는 앱 검사가 막는다.
  lockedExportLink: '구성원 명부 내보내기',

  cancelReservedTitle: '해지 예약됨',
  cancelReservedDesc: (date) => `${date} 이후 Free 플랜으로 전환됩니다.`,
  undoCancel: '해지 취소',

  freeSeatPrice: (limit) => `좌석당 무료 · 최대 ${seatNum(limit)}명`,
  paidSeatPrice: (price) => `좌석당 ${won(price)} / 월`,
  upgradeCta: (target) => `${target}으로 업그레이드`,
  changePlan: '좌석·플랜 변경',
  updateMethod: '결제수단 갱신',

  activeSeats: '활성 좌석',
  seatsTooltip: 'active 구성원 기준, 매 청구일에 확정됩니다',
  seatsFreeCount: (seats, limit) => `${seats} / ${limit}`,
  seatsPaidCount: (seats) => `${seatNum(seats)}명`,
  nearLimitWarning: 'Free 좌석 한도에 근접했습니다. 구성원을 더 추가하려면 업그레이드가 필요합니다.',
  // 도달·초과 머리 문구는 어드민 구성원 화면 좌석 요약 줄과 같은 말 (pivit-work PW-2561)
  seatCapTitle: 'Free 상한 도달: 업그레이드 필요',
  seatCapReachedDesc: '구성원을 더 추가하려면 업그레이드가 필요합니다.',
  seatCapOverDesc: (seats, limit) => `현재 ${seatNum(seats)}명으로 Free 한도(${seatNum(limit)}명)를 넘었습니다. 기존 구성원은 그대로 쓰실 수 있고, 새 구성원을 추가하려면 업그레이드가 필요합니다.`,
  // 수습도 좌석으로 센다(PW-1348) — 「재직」만 쓰면 수습이 빠지는 것처럼 읽힌다 (PW-1949).
  seatAutoNote: '좌석은 재직·수습 구성원 수로 자동 산정됩니다. 구성원 초대·비활성으로 조정 → 다음 청구일 반영.',
  manageMembers: '구성원 관리',
  // 연간 좌석 줄 (pivit-work PW-3506 · screen-billing-overview.policy.md §2 «연간 좌석 줄») — 고정 이름의 숫자
  annualSeatsPurchased: '구매한 좌석',
  annualSeatsUsed: '쓰는 중',
  annualSeatsVacant: '빈 자리',
  annualSeatsVacantWithPending: (vacant, pending) => `${seatNum(vacant)}(초대 대기 ${seatNum(pending)}명 포함)`,
  annualSeatsContractEnd: '계약 끝',
  annualSeatsVacantNote: '새 구성원은 빈 자리를 추가 결제 없이 씁니다.',
  annualSeatsFullNote: '좌석이 모두 찼습니다. 새 구성원을 더하려면 좌석을 추가해 주세요.',
  annualSeatsAdd: '좌석 추가',
  annualSeatsAutoNote: '연간은 구매한 좌석을 계약 끝까지 유지합니다. 인원이 줄면 빈 자리로 남고, 늘리려면 [좌석 추가]에서 신청한 달을 뺀 남은 달 몫을 결제합니다(계약 마지막 달은 남은 날만큼 일할).',
  // 송금으로 갱신하는 연간 회사의 다음 기간 예상 증가 인원 (pivit-work PW-4175 · overview §2)
  expectedSeatsLabel: '다음 기간 예상 증가 인원',
  expectedSeatsUnit: '명',
  expectedSeatsSave: '저장',
  expectedSeatsSum: ({ people, pendingInvites, expected, seats }) =>
    `지금 ${seatNum(people)}명${pendingInvites > 0 ? `(초대 대기 ${seatNum(pendingInvites)}명 포함)` : ''} + 예상 ${seatNum(expected)}명 = ${seatNum(seats)}석`,
  expectedSeatsNote: (billOn) =>
    `${billOn}에 이 인원으로 갱신 청구서를 보내 드립니다. 그 전까지 바꿀 수 있습니다. 이미 초대한 사람은 빼고 적어 주세요. 예상보다 적게 늘어도 남은 좌석은 환불되지 않고 빈 자리로 쓰실 수 있습니다.`,
  expectedSeatsIssued: ({ billedOn, seats, expected }) =>
    `${billedOn}에 ${seatNum(seats)}석(예상 증가 ${seatNum(expected)}명 포함)으로 갱신 청구서를 보내 드렸습니다. 갱신일에 인원이 ${seatNum(seats)}명을 넘으면 넘은 좌석의 1년분 청구서를 보내 드립니다.`,
  annualSeatsNextNote: '갱신일의 재직·수습 인원으로 다시 셉니다 · 이번 기간에 낸 금액은 돌려주지 않습니다',
  /** 갱신 청구서를 입금한 뒤 요금제를 바꾼 회사의 «다음 청구» 아래 한 줄(앱이 넣는다 · 없으면 그리지 않는다 · pivit-work PW-3869) */
  prepaidRenewalNextNote: null,

  nextBillingLabel: '다음 청구',
  // ── 요금제 변경 뒤의 다음 청구 · 업그레이드 철회 (pivit-work PW-2475 · screen-billing-overview §2·§4 ⓒ) ──
  nextBillingSubScheduledAnnual: (date, seats, price) => `${date} · ${seatNum(seats)}좌석 × ${won(price)} × 12개월(연간)`,
  nextBillingSubScheduledMonthly: (date, seats, price) => `${date} · ${seatNum(seats)}좌석 × ${won(price)}(월간)`,
  carriedDiffLine: (from, to, changedOn, days, amount) =>
    `+ 요금제 변경 차액 ${from} → ${to} · ${changedOn} ${days}일분 ${won(amount)}`,
  scheduledNote: (toAnnual) => (toAnnual
    ? '청구 주기 변경 예약: 이 청구부터 연간 결제로 바뀝니다(1년분 선결제)'
    : '청구 주기 변경 예약: 이 청구부터 월간 결제로 바뀝니다'),
  scheduledAutoPayAnnual: (date, month, day) => `${date}부터 매년 ${month}월 ${day}일 자동 결제`,
  scheduledAutoPayMonthly: (date, day) => `${date}부터 매월 ${day}일 자동 결제`,
  withdrawHoldNote: '환불 처리 중: 끝날 때까지 정기결제를 하지 않습니다',
  withdrawingTitle: '업그레이드 철회를 처리하고 있습니다',
  withdrawingDesc: (amount, from, current) =>
    `차액 환불(${won(amount)})이 끝나면 ${from}로 돌아갑니다. 그때까지 ${current}를 그대로 쓰실 수 있습니다.`,
  withdrawFailedTitle: '환불이 처리되지 않았습니다',
  withdrawFailedDesc: (current) => `운영팀이 연락드립니다. 환불이 끝날 때까지 ${current}가 유지됩니다.`,
  withdrawTitle: '업그레이드 철회 · 차액 환불',
  withdrawDescPaid: (from, to, amount) => `${from} → ${to}로 올린 차액 ${won(amount)} 전액을 돌려드리고 ${from}로 돌아갑니다.`,
  withdrawDescCarried: (amount, from) => `다음 청구서의 차액 ${won(amount)} 줄을 지웁니다. ${from}로 돌아갑니다.`,
  withdrawDescTail: (date) =>
    ` 구독은 해지되지 않으며 다음 청구일(${date})과 청구 기준일은 그대로입니다. 구독을 끝내시려면 돌아간 뒤 기간말 해지를 고르세요.`,
  withdrawActionPaid: (amount) => `업그레이드 철회하고 ${won(amount)} 환불`,
  withdrawAction: '업그레이드 철회',
  withdrawBusy: '처리하는 중...',
  withdrawLoading: '업그레이드를 철회할 수 있는지 확인하는 중...',
  refundLoading: '환불 금액을 불러오는 중...',
  // 즉시 해지·환불이 끝나지 않은 동안의 띠 (pivit-work PW-2476 · overview §2 «환불 처리 중 띠») — 구독은 환불이 «완료»될 때 해지된다.
  // 고객지원으로 받은 청약철회 요청 — 확정 대기 (pivit-work PW-2532 · overview §4 · cancellation-refund-policy §4.2).
  coolingOffTitle: '청약철회를 확정해 주세요',
  coolingOffDesc: (received, confirmBy, amount, paidTotal) =>
    amount < paidTotal
      ? `${received}에 받은 요청입니다. ${confirmBy}까지 [확정]을 누르시면 결제 금액 ${won(paidTotal)} 중 아직 돌려드리지 않은 ${won(amount)}을 환불하고 Free 로 바뀝니다. 확정하지 않으면 기간말 해지만 남습니다.`
      : `${received}에 받은 요청입니다. ${confirmBy}까지 [확정]을 누르시면 결제 금액 ${won(amount)}을 전액 환불하고 Free 로 바뀝니다. 확정하지 않으면 기간말 해지만 남습니다.`,
  coolingOffAction: '확정',
  coolingOffModalTitle: '청약철회 확정',
  coolingOffReceivedLabel: '접수 시각',
  coolingOffRequesterLabel: '요청자',
  coolingOffAmountLabel: '환불 금액',
  coolingOffAmountValue: (amount, paidTotal) =>
    amount < paidTotal
      ? `${won(amount)} (결제 금액 ${won(paidTotal)} 중 남은 금액 · VAT 포함)`
      : `${won(amount)} (결제 금액 전액 · VAT 포함)`,
  coolingOffConfirmByLabel: '확정 기한',
  coolingOffConfirmByValue: (confirmBy) => `${confirmBy}까지`,
  coolingOffNote: '확정하면 접수 시각을 기준으로 다시 판정해 결제 금액을 환불합니다. 환불이 끝나면 구독이 해지되고 Free 로 바뀝니다. 확정하지 않으면 기간말 해지만 남습니다.',
  coolingOffSubmit: (amount) => `확정하고 ${won(amount)} 환불`,
  // 즉시 해지·환불이 끝나지 않은 동안의 띠 (pivit-work PW-2476 · overview §2 «환불 처리 중 띠») — 구독은 환불이 «완료»될 때 해지된다.
  cancelRefundProcessingTitle: '즉시 해지·환불을 처리하고 있습니다',
  cancelRefundProcessingDesc: (amount) =>
    `환불(${won(amount)})이 끝나면 구독이 해지되고 Free 로 바뀝니다. 그때까지 지금 요금제를 그대로 쓰실 수 있고, 정기결제는 하지 않습니다.`,
  cancelRefundFailedTitle: '환불이 처리되지 않았습니다',
  cancelRefundFailedDesc: '운영팀이 연락드립니다. 환불이 끝날 때까지 구독은 그대로 유지됩니다.',
  cancelRefundHoldNote: '환불 처리 중: 끝날 때까지 정기결제를 하지 않습니다',
  // 출시 혜택이 끝나는 인상 청구일의 다음 청구 (pivit-work PW-2647 · overview §2 «다음 청구 — 출시 혜택이 끝나는 인상 청구일»)
  launchBenefitPendingNote: (date) =>
    `요금 변경에 동의하셔야 결제됩니다. 동의하지 않으시면 이 청구는 없고 ${date}부터 서비스 이용이 정지됩니다`,
  launchBenefitAgreedNote: (price) => `요금 변경에 동의하셨습니다. 이 청구부터 좌석당 ${won(price)}/월`,
  // 요금 변경 통지만 못 불러와 동의 여부를 모를 때 — 동의 여부와 무관하게 맞는 한 줄 (pivit-work PW-2647 · overview §5 11-09 정정)
  launchBenefitUnknownNote: (date) =>
    `이 청구는 요금 변경에 동의하신 경우에만 결제됩니다. 동의하지 않으시면 이 청구는 없고 ${date}부터 서비스 이용이 정지됩니다`,
  refundBusy: '처리하는 중...',
  refundLineSubscription: '구독 결제',
  refundLinePlanChange: '요금제 변경 차액 결제',
  // 함께 돌려주는 «전자결재 · 휴가 패키지» 결제분 (pivit-work PW-2782 · 해지·환불 정책 §2-A «기본 구독 해지» 행)
  refundLineAddon: '전자결재 · 휴가 패키지',
  // 인정된 연간 중도 해지의 좌석 추가 결제 줄 (pivit-work PW-3503 · §0 «범위»)
  refundLineSeat: '좌석 추가 결제',
  // 연간은 다음 갱신 때 1년분이 나간다 — 금액이 1년분이니 줄도 개월 수를 말한다 (PW-757).
  // 날짜를 모르면(첫 결제 전 등) 날짜 없이 — «null ·»이 찍히지 않게 (pivit-work PW-2476).
  nextBillingSub: (date, seats, price, months = 1) =>
    `${date ? `${date} · ` : ''}${seatNum(seats)}좌석 × ${won(price)}${months > 1 ? ` × ${months}개월` : ''}`,
  // ── «전자결재 · 휴가 패키지» 줄 (pivit-work PW-2782 · screen-billing-overview «애드온 줄» 행) ──
  addonName: '전자결재 · 휴가 패키지',
  addonOff: '사용 안 함',
  addonTrial: (date) => `체험 중 · ${date}까지`,
  addonTrialDday: (n) => `D-${n}`,
  addonActive: (price) => `사용 중 · 좌석당 ${won(price)}`,
  addonCancelScheduled: (date) => `해지 예정 · ${date}까지`,
  addonLapsed: '꺼짐 · 결재 문서·휴가 기록은 읽기 전용',
  addonLocked: '결제 실패로 잠김',
  addonManage: '관리',
  heyPvNextLine: (monthly, months = 1) => `+ Hey, PV 월 ${won(monthly)}${months > 1 ? ` × ${months}개월` : ''}`,
  addonNextLine: (seats, price, months = 1) =>
    `+ 전자결재 · 휴가 패키지 ${seatNum(seats)}좌석 × ${won(price)}${months > 1 ? ` × ${months}개월` : ''}`,
  methodLabel: '기본 결제수단',
  methodDisplay: (brand, last4) => `${brand} ···· ${last4}`,
  methodExp: (exp) => `유효기간 ${exp}`,
  noMethod: '등록된 결제수단 없음',
  // 결제수단이 없을 때 등록으로 가는 버튼과, 구독 중이면 다음 청구가 실패한다는 안내(§3·§7).
  registerMethod: '결제수단 등록',
  noMethodNextFail: '다음 청구일에 결제가 실패합니다. 그 전에 결제수단을 등록해 주세요.',
  // 첫 청구 주기 배지(§2) — 첫 정기결제까지 남은 날과 정기결제일.
  firstCycleBadge: (daysLeft, anchorDay) =>
    `첫 청구 주기 · ${daysLeft}일 후 ${anchorDay}일 첫 정기결제`,
  // 정기결제일 안내(§7 「앵커일 계산 표시」) — 29~31일이면 그날이 없는 달은 말일.
  anchorNote: (anchorDay) =>
    anchorDay >= 29
      ? `매월 ${anchorDay}일(해당 일자가 없는 달은 말일)`
      : `매월 ${anchorDay}일`,

  viewHistory: '청구 내역·영수증 보기',
  // 판 맨 아래 버튼 줄의 [결제수단 관리 →] (pivit-work PW-3132 — 전에는 앱이 판 밖 아래에 따로 그렸다)
  manageMethods: '결제수단 관리',
  cancelSubscription: '구독 해지',

  cancelModalTitle: '구독 해지 방식 선택',
  // 해지 방식 선택 · 청약철회 확정 창 첫 줄. purchased 는 연간 «이용 중»에만 오는 구매한 좌석 — 오면 활성 구성원 수 대신 그 값(pivit-work PW-4085)
  cancelModalSub: (planLabel, seats, interval, purchased = null) =>
    purchased != null && interval === 'annual'
      ? `${planLabel} · 구매한 좌석 ${seatNum(purchased)} · 연간 결제`
      : `${planLabel} · ${seatNum(seats)}좌석 · ${interval === 'annual' ? '연간 결제' : '월간 결제'}`,
  periodEndTitle: '기간말 해지',
  periodEndBadge: '(권장·환불 없음)',
  periodEndDesc: (date, planLabel) =>
    `${date}까지 ${planLabel} 기능을 계속 사용한 뒤 Free로 전환됩니다. 잔여기간 환불은 없습니다. 기간 내 해지 취소 가능.`,
  periodEndAction: '기간말 해지 예약',

  arrearsTitle: '결제되지 않은 청구서가 있습니다',
  arrearsDesc: (billedOn, amount) =>
    `${billedOn} 청구 ${won(amount)}(부가세 포함)이 아직 결제되지 않았습니다. 유료 요금제를 다시 쓰시려면 먼저 이 금액을 결제해 주세요.`,
  arrearsNoPerm: '결제 권한이 없습니다. 결제 담당자에게 문의하세요.',
  arrearsAction: '미납 결제',
  pastDueNewAnchorNote: '결제하신 날이 새 청구일이 되고, 그 전에는 새 청구가 없습니다',
  // 미납(past_due) 해지 — 환불 대상 결제가 없어 무환불 즉시 해지 하나만 있다
  // (screen-billing-overview.policy.md §7 · cancellation-refund-policy.md §10 · PW-1619).
  pastDueCancelTitle: '해지',
  pastDueCancelBadge: '(환불 없음)',
  pastDueCancelDesc: (planLabel) =>
    `결제가 밀려 있어 환불은 없습니다. 누르면 바로 ${planLabel} 구독이 끝나고 Free로 전환됩니다. 데이터는 보존됩니다.`,
  pastDueCancelAction: '해지하기',

  refundTitle: '즉시 해지 + 환불',
  refundCoolingDesc: '결제 후 7일 이내·유료기능 미사용: 청약철회로 전액 환불됩니다.',
  // 청약철회 기한(cancellation-refund-policy.md §10 「철회 가능 기한 D-n」). 마지막 날이면 D-0 대신 「오늘까지」.
  refundCoolingDeadline: (daysLeft, lastDate) =>
    daysLeft > 0
      ? `철회 가능 기한 D-${daysLeft} (${lastDate}까지)`
      : `철회 가능 기한 오늘까지 (${lastDate})`,
  refundAnnualDesc: (months, listMonthly) =>
    `연간 선결제 중도 해지: 사용분(${months}개월 × 정가 ${won(listMonthly)})을 차감한 잔액을 환불합니다.`,
  expectedRefund: '예상 환불액',
  refundNote: '실제 환불액은 결제·해지 기준으로 서버에서 재계산됩니다. 즉시 해지 시 구독이 바로 종료됩니다.',
  refundAction: (amount) => `즉시 해지하고 ${won(amount)} 환불`,
  annualZeroNote: (months) =>
    `사용분이 결제액 이상이라 환불 대상 금액이 없습니다(${months}개월 사용). 기간말 해지를 권장합니다.`,
  monthlyNoRefundNote: '월간 구독은 중도 환불이 없습니다. 기간말 해지로 남은 기간까지 사용하세요.',
  // 연간 «해지 불가» (pivit-work PW-3503 · cancellation-refund-policy §0 · overview §4 «해지 방식 선택 모달 — 연간») —
  // 운영 «중도 해지 인정»이 없는 연간 구독의 ⓑ 자리. 첫 문장은 굵게, 이어 계약 끝날 · 고객지원 안내 · [고객지원 문의].
  annualNoRefundLead: '연간 구독은 약정 기간 중 해지해도 남은 기간을 환불하지 않습니다.',
  annualNoRefundRest: (lastDay) =>
    `계약 끝날(${lastDay})까지 쓰고 갱신되지 않습니다. PIVIT 책임으로 서비스를 쓰지 못했거나 법령에 따라 중도 해지할 수 있는 경우에는 고객지원으로 요청해 주세요. 운영팀이 확인하면 이 창에서 즉시 해지·환불을 고르실 수 있습니다.`,
  contactSupport: '고객지원 문의',
  // 해지 예약 중 + 인정 (overview §2 · §4 «[즉시 해지·환불] — 해지 예약 배너») — ⓐ 자리 한 줄 · 배너 안내 줄 · 배너 버튼
  periodEndAlreadyReserved: (lastDay) =>
    `기간말 해지가 이미 예약되어 있습니다(${lastDay}까지 이용 · 환불 없음).`,
  // 계약 끝날 = 다음 청구일 전날 ('YYYY-MM-DD'). 앱이 날짜 표기를 바꾸려면 덮어쓴다.
  contractLastDay: (nextBillingAt) => {
    if (!nextBillingAt) return '';
    const d = new Date(`${nextBillingAt}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return nextBillingAt;
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  },
  // 기간말 해지를 예약한 동안의 「다음 청구」 칸 — 금액 · 날짜 대신 두 줄 (pivit-work PW-4451 · overview §2 «다음 청구일·예상 청구액»)
  noNextBilling: '예정된 청구가 없습니다',
  noNextBillingUntil: (nextBillingAt) => {
    const lastDay = DEFAULT_LABELS.contractLastDay(nextBillingAt);
    return lastDay ? `${lastDay}까지 이용하실 수 있습니다` : '';
  },
  midtermBannerLine: null,
  midtermBannerAction: '즉시 해지·환불',
  close: '닫기',

  // ── 협의 단가 계약 (PW-344 ⑤) ────────────────────────────
  contractBadge: '협의 단가 계약',
  contractSeatsLabel: '계약 좌석',
  contractSeatsValue: (min, max) => (max == null ? `${seatNum(min)}명 이상` : `${seatNum(min)}~${seatNum(max)}명`),
  contractMinNote: (min) => `최소 ${seatNum(min)}명은 청구 하한`,
  contractPeriodLabel: '계약 기간',
  contractPeriodNote: '종료 시 동일 단가 자동 갱신',
  contractBilledSeatsLabel: '청구 좌석',
  contractBilledSeatsValue: (seats) => `${seatNum(seats)}명`,
  contractBilledSeatsNote: (base, over, underMin) =>
    over > 0 ? `기본 ${base} + 초과 ${over}` : underMin ? '약정 하한 적용' : '활성 좌석 기준',
  contractOverMaxNotice: (max, over, unit) =>
    `계약 좌석 범위(${seatNum(max)}명)를 초과했습니다. 구성원 추가는 계속 가능하며, 초과 ${seatNum(over)}좌석은 ${won(unit)} 단가로 청구되고 영업팀에 통지됩니다.`,
  contractUnderMinNotice: (seats, min) =>
    `활성 좌석(${seatNum(seats)}명)이 약정 최소 좌석보다 적어 ${seatNum(min)}명 기준으로 청구됩니다. 구성원을 줄여도 청구 금액은 이 하한 아래로 내려가지 않습니다.`,
  contractRenewSoonNotice: (days) =>
    `계약 종료까지 D-${days} 입니다. 별도 조치가 없으면 현재 협의 단가 그대로 자동 갱신됩니다. 구독이 끊기지 않습니다. 조건을 다시 협의하려면 영업팀에 문의해 주세요.`,
  // 갱신 견적에 동의한 회사(pivit-work PW-3852 · overview 정책 §2 «계약 만료 임박 안내» ⇒ 2026-12-19)
  contractRenewAgreedNotice: (days, start) =>
    `D-${days} · 갱신 조건에 동의하셨습니다. ${start}부터 새 조건으로 갱신되며 구독이 끊기지 않습니다.`,
  contractContactSales: '영업팀 문의',

  // ── 베타 출시 혜택 · 요금 인상 동의 (pivit-work PW-2360 · spec-billing §2.7.3-A · §3.2-D) ──
  launchBenefitTag: (until) => ` · 베타 출시 혜택 · ${until}까지`,
  // 끝 구절 — 동의하지 않으면 이용 정지 (pivit-work PW-2549 · overview «베타 출시 혜택 표시» 행)
  launchBenefitAfter: (price) => `그 뒤 좌석당 ${won(price)} / 월. 바뀌기 30일 전에 동의를 여쭙니다 · 동의하지 않으시면 혜택이 끝난 뒤 첫 결제일부터 이용이 정지됩니다(기록 보기 · 결제는 됩니다).`,
  priceChangeTitle: '요금 변경 안내: 동의가 필요합니다',
  priceChangeReason: (date) => `베타 출시 혜택 단가 기간이 ${date}에 끝납니다.`,
  priceChangeBody: (planLabel, chargeDate, oldPrice, newPrice) =>
    `${planLabel} 좌석 단가가 ${chargeDate} 결제부터 ${won(oldPrice)}→${won(newPrice)}/월로 바뀝니다. 동의하지도 해지하지도 않으시면 ${chargeDate}부터 서비스 이용이 정지됩니다.`,
  priceChangeAction: '변경 내용 확인',
  priceChangeNoPerm: '동의는 결제 권한자만 할 수 있습니다. 결제 담당자에게 문의하세요.',
  priceChangeConsentedTitle: (chargeDate, newPrice) =>
    `요금 변경에 동의했습니다(${chargeDate} 결제부터 좌석당 ${won(newPrice)})`,
  priceChangeModalTitle: '요금 변경 내용 확인',
  // 정가 인상 동의 창 첫 줄 — 해지 창 첫 줄에서 요금제만 뺀 모양(pivit-work PW-4085)
  priceChangeModalSub: (seats, interval, purchased = null) =>
    purchased != null && interval === 'annual'
      ? `구매한 좌석 ${seatNum(purchased)} · 연간 결제`
      : `${seatNum(seats)}좌석 · ${interval === 'annual' ? '연간 결제' : '월간 결제'}`,
  priceChangeWhenLabel: '적용 시점',
  priceChangeWhenValue: (chargeDate) => `${chargeDate} 정기결제부터`,
  priceChangePriceLabel: '좌석 단가',
  priceChangePriceValue: (oldPrice, newPrice) => `${won(oldPrice)} → ${won(newPrice)} / 월`,
  priceChangeEstimateLabel: '예상 결제 금액',
  priceChangeEstimateValue: (amount, seats) => `${won(amount)} / 월 (VAT 별도 · 지금 ${seatNum(seats)}좌석 기준)`,
  priceChangeEstimateNote: '실제 금액은 그날 활성 좌석으로 정합니다.',
  priceChangeMethodLabel: '결제 방법',
  priceChangeMethodValue: (last4) =>
    last4 ? `등록된 결제수단(끝자리 ${last4})으로 자동 결제 · 변경 없음` : '등록된 결제수단으로 자동 결제 · 변경 없음',
  priceChangeCancelLabel: '해지',
  priceChangeCancelValue: (chargeDate) =>
    `${chargeDate} 전까지 해지할 수 있습니다. 해지하면 이번 주기가 끝난 뒤 Free 로 바뀌며, 남은 기간 환불은 해지·환불 정책을 따릅니다.`,
  // 무응답이면 인상 청구일부터 이용 정지 (pivit-work PW-2549 · overview «혜택 종료 사유 줄» 행) — 날짜를 받는다
  priceChangeNoResponse: (chargeDate) =>
    `동의하지도 해지하지도 않으시면 ${chargeDate}부터 서비스 이용이 정지됩니다. 기존 기록은 그대로 보실 수 있고, 정가로 결제하시면 바로 다시 이용하실 수 있습니다.`,
  priceChangeAgree: '변경된 요금에 동의',
  priceChangeCancelSubscription: '구독 해지',

  // ── 이용 정지 · 해지 신청 (pivit-work PW-2549·PW-2550 · screen-billing-overview «이용 정지 배너»·«해지 신청» 행) ──
  suspendedSeatPrice: '결제된 기간 없음',
  suspendedTitle: '서비스 이용이 정지되었습니다. 기존 기록은 보실 수 있습니다',
  suspendedDesc: (since) =>
    `베타 출시 혜택이 끝나 요금 변경에 동의하지 않으셔서 ${since}부터 정지되었습니다. 유료 요금제를 정가로 결제하시면 그 순간 다시 이용하시고, 결제한 날이 새 청구일이 됩니다. 해지를 원하시면 [해지 신청]을 눌러 주세요. 운영팀이 확인한 뒤 해지됩니다.`,
  suspendedNoPerm: '결제 권한이 없습니다. 결제 담당자(Owner·billing_admin)에게 문의하세요.',
  suspendedContactSupport: '고객지원 문의',
  suspendedRequestCancel: '해지 신청',
  suspendedPay: '결제하고 다시 이용하기',
  cancelRequestPendingTitle: (date) => `해지 신청을 받았습니다 · ${date}`,
  cancelRequestPendingDesc:
    '운영팀이 확인하고 있습니다. 인정되면 Free 플랜으로 바뀌고 메일로 알려 드립니다. 그 전까지는 지금처럼 기록 보기와 결제만 됩니다.',
  cancelRequestWithdraw: '해지 신청 취소',
  cancelRequestRejectedTitle: (reason) => `해지 신청이 반려되었습니다: ${reason}`,
  cancelRequestRejectedDesc: '궁금한 점은 고객지원으로 문의해 주세요. 다시 신청하실 수 있습니다.',
  cancelRequestModalTitle: '해지를 신청하시겠습니까?',
  cancelRequestModalBody:
    '해지가 인정되면 유료 구독이 끝나고 Free 플랜으로 바뀝니다. 기록은 그대로 남고, 구성원이 5명을 넘으면 새 구성원을 추가할 수 없습니다. 전자결재 · 휴가 패키지는 이미 꺼져 있습니다.',
  cancelRequestModalNote: '운영팀이 확인한 뒤 인정되면 메일로 알려 드립니다. 정산은 신청하신 날의 달을 기준으로 정합니다.',
  cancelRequestReasonLabel: '해지 사유 (선택)',
  cancelRequestSubmit: '해지 신청',
  cancelRequestWithdrawTitle: '해지 신청을 취소하시겠습니까?',
  cancelRequestWithdrawBody: '서비스는 계속 정지된 상태입니다.',
  cancelRequestWithdrawSubmit: '신청 취소',
};

function mergeLabels(provided) {
  if (!provided) return DEFAULT_LABELS;
  return {
    ...DEFAULT_LABELS,
    ...provided,
    statusLabels: { ...DEFAULT_LABELS.statusLabels, ...(provided.statusLabels || {}) },
  };
}

// onClick 이 돌려주는 약속(Promise)은 Button 에 넘기지 않는다 — 넘기면 Button 이 글자를 감추고 도는 표시만 띄워,
// 화면이 직접 바꾸는 «다운로드 중…»·«카드 인증 창을 여는 중...» 같은 진행 글자가 안 보인다(기획서가 글자로 정함).
const fireOnly = (onClick) => (onClick ? (e) => { onClick(e); } : undefined);
// 이 화면의 버튼은 모두 공용 Button(디자이너 어드민 버튼과 같은 값)으로 그린다 (pivit-work PW-2938).
// kind 가 곧 variant — 되돌릴 수 있는 위험 자리는 'danger-ghost', 확인 창의 마지막 단추만 'danger'.
function Btn({ children, onClick, kind = 'primary', size, disabled, pending, pendingLabel }) {
  return (
    <Button variant={kind} size={size} onClick={fireOnly(onClick)} disabled={disabled} pending={pending} pendingLabel={pendingLabel}>
      {children}
    </Button>
  );
}
/** `editHidden` 이고 고칠 수 없으면 실행 버튼 자리에 아무것도 그리지 않는다 */
const NoBtn = () => null;

/** 띠 아이콘 16 — 색은 `BillingNotice` 가 뜻(tone)으로 칠한다. */
const ICON = 16;

/**
 * 이번 달 사용량 배너 한 장 — 녹음 풀(PW-1023)과 유료 AI 실행(PW-2191)이 같은 모양을 쓴다.
 * `banner` 가 없으면 그리지 않는다. 모양은 상태 띠(`BillingNotice` warn).
 */
function UsageBanner({ banner, canEdit, testId, editHidden = false }) {
  if (!banner) return null;
  return (
    <BillingNotice
      tone="warn"
      icon={<AlertTriangleGlyph size={ICON} />}
      testId={testId}
      role="status"
      title={banner.title}
      lines={sentences(banner.body)}
      fix={[!canEdit && !editHidden && banner.noPermText]}
      actions={banner.actionLabel && !(editHidden && !canEdit) && (
        <Btn kind={banner.actionKind === 'secondary' ? 'secondary' : 'primary'}
          onClick={banner.onAction} disabled={!canEdit}>
          {banner.actionLabel}
        </Btn>
      )}
    />
  );
}

/** 판 안 작은 글 — 13·12 크기, 뜻은 색으로만. */
const TEXT_SM = { margin: 0, fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)', color: 'var(--text-secondary)' };
const TEXT_XS = { margin: 0, fontSize: 'var(--font-size-text-xs)', lineHeight: 'var(--line-height-text-xs)', color: 'var(--text-secondary)' };
const TONE_COLOR = {
  warn: 'var(--text-warning-primary)',
  bad: 'var(--text-error-primary)',
  ok: 'var(--text-success-primary)',
  brand: 'var(--text-brand-secondary)',
};
/** 구역 안 한 줄 — 왼쪽 이름 · 값, 오른쪽 끝 버튼(`marginLeft: auto`). */
const ROW = { display: 'flex', alignItems: 'center', gap: 'var(--spacing-lg)', flexWrap: 'wrap', minWidth: 0 };
const ROW_KEY = {
  display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)',
  fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)', fontWeight: 600, color: 'var(--text-secondary)',
};
const ROW_VALUE = { fontSize: 'var(--font-size-text-md)', lineHeight: 'var(--line-height-text-md)', fontWeight: 700, color: 'var(--text-primary)' };
const PUSH_RIGHT = { marginLeft: 'auto', flex: 'none' };
/** 진행 막대 8 — 원온원 KPI 막대(.ono-kpi-bar) 바탕 · 모서리. 채움은 뜻 색. */
const BAR = { width: '100%', height: 'var(--spacing-md)', background: 'var(--alpha-black-3)', borderRadius: 'var(--radius-xs)', overflow: 'hidden' };
const barFill = (pct, color) => ({ width: `${pct}%`, height: '100%', background: color });
/** 다음 청구 · 기본 결제수단 두 칸 — 칸 사이 세로선(designer.css .kpi 숫자 칸). */
const TWO_COL = { display: 'grid', gridTemplateColumns: '1fr 1fr', minWidth: 0 };
const COL = { display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xxs)', minWidth: 0 };
const COL_RIGHT = { ...COL, borderLeft: '1px solid var(--border-secondary)', paddingLeft: 'var(--spacing-3xl)' };
const COL_LEFT = { ...COL, paddingRight: 'var(--spacing-3xl)' };
const ONE_COL = { display: 'block', minWidth: 0 };
const AMOUNT = {
  margin: 'var(--spacing-xs) 0 0', fontSize: 'var(--font-size-display-xs)', lineHeight: 'var(--line-height-display-xs)',
  fontWeight: 700, color: 'var(--text-primary)',
};
const EXPECTED_SEATS = { marginTop: 'var(--spacing-lg)' };
const EXPECTED_SEATS_ROW = { display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', flexWrap: 'wrap' };
const EXPECTED_SEATS_INPUT = { width: 'calc(6ch + 40px)', textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 600 };
const METHOD = { margin: 'var(--spacing-md) 0 0', ...ROW_VALUE };
/** 창 안 선택지 — 칸 이름(FormModal.Field `.tl-group-modal-label` 18/28) + 설명 줄 + 버튼. 상자 없이. */
const OPTION = { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--spacing-md)' };
const OPTION_TAG = { marginLeft: 'var(--spacing-sm)', fontSize: 'var(--font-size-text-xs)', fontWeight: 600, color: 'var(--text-secondary)' };
/** 창 안 «이름 — 값» 줄 (청약철회 · 요금 변경 창). */
const KV_ROW = {
  display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-xl)',
  padding: 'var(--spacing-md) 0', borderBottom: '1px solid var(--border-secondary)', ...TEXT_SM,
};
const KV_KEY = { flex: 'none', color: 'var(--text-secondary)' };
const KV_VALUE = { color: 'var(--text-primary)', fontWeight: 600, textAlign: 'right' };

// 구독 현황 «전자결재 · 휴가 패키지» 한 줄 (pivit-work PW-2782 · overview «애드온 줄» 행). 사고 해지하는 곳은 플랜 화면 카드다 —
// 여기서는 상태만 보이고 [관리 →]로 보낸다. 상태는 공용 딱지 — 체험 중 = 브랜드(플랜 화면과 같은 색) · 해지 예정 = 경고 ·
// 꺼짐 = 중립 · 잠김 = 위험. 체험이 14일 이하로 남으면 경고 딱지.
function AddonSection({ addon, labels, onManage }) {
  let text = labels.addonOff;
  let tone = 'neutral';
  if (addon.phase === 'trial') {
    const left = addon.trialDaysLeft;
    text = labels.addonTrial(addon.trialEndDate) + (left != null && left <= 3 ? ` · ${labels.addonTrialDday(left)}` : '');
    // 14일 이하로 남으면 경고 — screen-billing-overview.policy.md «애드온 줄» 행
    tone = left != null && left <= 14 ? 'warning' : 'accent';
  } else if (addon.phase === 'active') {
    text = labels.addonActive(addon.interval === 'annual' ? addon.priceAnnual : addon.priceMonthly);
    tone = 'success';
  } else if (addon.phase === 'cancel_scheduled') {
    text = labels.addonCancelScheduled(addon.lastDay);
    tone = 'warning';
  } else if (addon.phase === 'lapsed') {
    text = labels.addonLapsed;
  } else if (addon.phase === 'locked') {
    text = labels.addonLocked;
    tone = 'danger';
  }
  return (
    <Panel.Section>
      <div data-testid="billing-addon-row" style={ROW}>
        <span style={{ ...ROW_KEY, color: 'var(--text-primary)' }}>{labels.addonName}</span>
        <StatusBadge className="ono-done-badge" tone={tone} data-testid="billing-addon-row-status">{text}</StatusBadge>
        <span style={PUSH_RIGHT}>
          <LinkButton onClick={onManage}>{labels.addonManage}</LinkButton>
        </span>
      </div>
    </Panel.Section>
  );
}

/**
 * 이번 달 녹음 사용량 구역 (PW-1023 · 시안 «이름 · 숫자 · 막대 8»). 값은 앱이 문장까지 만들어 넘긴다 —
 * `{ title, status: 'ok'|'warning'|'over', statusText, unlimitedText, summary, percent, simulate: { label, onClick } | null }`.
 */
function UsageSection({ usage }) {
  const pct = Math.max(0, Math.min(100, Math.round(usage.percent ?? 0)));
  const fill = usage.status === 'over' ? 'var(--utility-error-500)'
    : usage.status === 'warning' ? 'var(--utility-warning-500)' : 'var(--bg-brand-solid)';
  return (
    <Panel.Section testId="billing-usage-section">
      <Stack gap="md">
        <div style={ROW}>
          <span style={ROW_KEY}>{usage.title}</span>
          {usage.statusText && (
            <span style={{ ...TEXT_XS, fontWeight: 700, color: usage.status === 'over' ? TONE_COLOR.bad : TONE_COLOR.warn }}>
              {usage.statusText}
            </span>
          )}
          {!usage.unlimitedText && (
            <span data-testid="usage-summary" style={{ ...TEXT_SM, ...PUSH_RIGHT, fontWeight: 600, color: 'var(--text-primary)' }}>
              {usage.summary}
            </span>
          )}
        </div>
        {usage.unlimitedText ? (
          <p style={TEXT_SM}>{usage.unlimitedText}</p>
        ) : (
          <div style={BAR}><div style={barFill(pct, fill)} /></div>
        )}
        {usage.simulate && (
          <div>
            <Button data-testid="simulate-usage" variant="secondary" size="sm" onClick={usage.simulate.onClick}>
              {usage.simulate.label}
            </Button>
          </div>
        )}
      </Stack>
    </Panel.Section>
  );
}

/** 다음 기간 예상 증가 인원 — 숫자 칸 줄은 좌석 추가 화면 «추가할 좌석»(`BillingSeatAddCanvas`)과 같은 칸 · 같은 간격. */
function ExpectedSeats({ labels, data, seats, draft, expected, canEdit, onDraft, onSave }) {
  const inputId = useId();
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      if (await onSave?.(expected)) onDraft(null);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div data-testid="billing-expected-seats" style={EXPECTED_SEATS}>
      <Stack gap="sm">
        {canEdit && (
          <>
            <label htmlFor={inputId} style={ROW_KEY}>{labels.expectedSeatsLabel}</label>
            <div style={EXPECTED_SEATS_ROW}>
              <input id={inputId} type="text" inputMode="numeric" className="tl-emp-input"
                data-testid="billing-expected-seats-input" style={EXPECTED_SEATS_INPUT}
                value={draft ?? String(data.saved)} disabled={saving}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  onDraft(digits === '' ? '' : String(Math.min(data.max, Number(digits))));
                }} />
              <span style={TEXT_SM}>{countWord(labels.expectedSeatsUnit, expected)}</span>
              <Button variant="secondary" size="sm" data-testid="billing-expected-seats-save"
                pending={saving} disabled={expected === data.saved} onClick={save}>
                {labels.expectedSeatsSave}
              </Button>
            </div>
          </>
        )}
        <p data-testid="billing-expected-seats-sum" aria-live="polite" style={{ ...TEXT_SM, color: 'var(--text-primary)' }}>
          {labels.expectedSeatsSum({ people: data.people, pendingInvites: data.pendingInvites, expected, seats })}
        </p>
        <p style={TEXT_XS}>{labels.expectedSeatsNote(data.billOn)}</p>
      </Stack>
    </div>
  );
}

export default function BillingOverviewCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  subscription = {
    planCode: 'free', status: 'free', seats: 0, cancelAtPeriodEnd: false,
    interval: 'monthly', nextBillingAt: null, periodAmount: 0, method: null,
  },
  /**
   * `seatPriceAnnual` 은 연간 할인 단가(월 환산)다. 연간 구독이면 좌석 단가를 이 값으로
   * 말한다 — 정가 월 단가를 보이면 실제 청구 단가와 다르다 (PW-757).
   */
  plan = { label: '', seatPrice: 0, seatPriceAnnual: null, seatLimit: null },
  upgradeTargetLabel = null,
  refundQuote = { eligible: false, reason: 'none' },
  canEdit = false,
  /**
   * 고칠 수 없는 사람(`canEdit` 거짓)에게 실행 버튼을 꺼진 채 세우지 않고 숨긴다 — 읽기만 하는 사람(pivit-work PW-3583 «대표 보기»)용.
   * [좌석·플랜 변경] · [업그레이드] · [구독 해지] · [결제수단 갱신] · 띠의 실행 버튼 · 그 까닭 글(`*NoPerm`). 기본은 지금 그대로(꺼진 채 보임).
   */
  editHidden = false,
  /** 미납이 남은 해지 회사 (pivit-work PW-2526) — `{ billedOn, amount }`. 있으면 미납 띠 + [업그레이드] 자리에 [미납 결제]. */
  arrears = null,
  labels: providedLabels,
  /**
   * 협의 단가 **계약** (PW-344 ⑤). `accepted` 견적이 있을 때만 채워지고, 정가 플랜은
   * `null` 이라 계약 표기가 하나도 뜨지 않는다 — 수락되지 않은 견적이 계약처럼 보이면
   * 「견적은 결제가 아니다」 불변식이 화면에서 깨진다.
   *
   * `{ seatPrice, minSeats, maxSeats, overageSeatPrice, contractStart, contractEnd,
   *    billedSeats, overageSeats, daysUntilContractEnd, renewalAgreedStart }`
   * `renewalAgreedStart` — 갱신 견적에 동의해 계약 종료일 다음 날 시작하는 새 계약의 시작일(PW-3852). 없으면 종전 만료 임박 문구.
   */
  contract = null,
  /**
   * 연간 «이용 중»의 좌석 (pivit-work PW-3506 · overview policy §2 «연간 좌석 줄»). 있으면 «활성 좌석» 게이지 대신
   * «구매한 좌석 · 쓰는 중 · 빈 자리 · 계약 끝» 네 칸과 안내 한 줄을 그린다. 월간 · 체험 · Free · 해지는 `null`.
   * `{ purchased, used, vacant, pendingInvites, contractEnd }`
   */
  annualSeats = null,
  /**
   * 송금으로 갱신하는 연간 회사의 다음 기간 좌석 (pivit-work PW-4175 · overview policy §2 «다음 기간 예상 증가 인원»). 조건 밖이면 `null`.
   * - 청구서를 내기 전 `{ state: 'open', people, pendingInvites, saved, billOn, max, preview(expected) → { seats, amount, line } }`
   *   — 금액과 좌석은 앱이 센다. 저장하지 않은 숫자로도 위 금액이 바로 바뀐다.
   * - 낸 뒤 `{ state: 'issued', billedOn, seats, expected }`
   */
  nextPeriodSeats = null,
  /** 예상 증가 인원 [저장] — 끝나면 저장됐는지를 돌려준다. 저장되지 않으면 적은 값을 칸에 남긴다. */
  onSaveExpectedSeats,
  /** 연간 좌석 줄의 [좌석 추가] — 결제 권한자(`canEdit`)에게만 보인다. 안 주면 버튼이 없다. */
  onAddSeats,
  /** 지금 좌석을 따로 추가할 수 없는 까닭 `{ note, actionLabel, onAction }` — 연간 좌석 안내 아래 한 줄 + 글자 단추 (pivit-work PW-4219). */
  annualSeatsHold = null,
  /** 좌석에 세지 않는 계정 안내 한 줄 — 좌석 게이지 · 연간 좌석 줄 바로 아래 (pivit-work PW-4219). */
  seatFreeNote = null,
  /**
   * 녹음 풀 배너 (PW-1023 · screen-billing-overview.policy.md 「녹음 풀 배너」 행).
   * 회사 녹음 시간을 80% 이상 썼거나 다 썼을 때만 채운다 — `null` 이면 그리지 않는다.
   * 문구는 상태·요금제마다 달라 앱이 만들어 넘긴다. 녹음 화면에는 띄우지 않는다.
   *
   * `{ title, body, actionLabel, actionKind: 'primary' | 'secondary', onAction, noPermText? }`
   * - `actionKind` — Free 의 [결제하고 계속 쓰기]는 primary, 유료의 [영업팀 문의]는 secondary
   * - `noPermText` — 결제 권한이 없는 사람에게 버튼 대신 덧붙이는 한 줄(버튼은 잠긴다)
   */
  recordingBanner = null,
  /**
   * 결제 방법 띠 (pivit-work PW-3272) — 입금 대기 · 일부 받음 · 살펴보는 중 · 초과 갱신. 결제 실패 띠 바로 위에 쌓는다.
   * `[{ key, tone: 'info'|'warn', title, body, actionLabel, onAction, noPermText?, testId }]`
   */
  paymentBanners = [],
  /** 계좌로 내는 회사의 결제 실패 띠 버튼 `{ actionLabel, onAction }` — 없으면 [지금 갱신] 그대로 (PW-3272) */
  dunningDeposit = null,
  /**
   * 정기 결제 방법이 회사 통장 송금인 회사 `{ label, desc }` (PW-3272) — 등록된 카드가 없어도 «결제수단 없음» 경고 ·
   * «다음 청구일에 결제가 실패합니다» · [결제수단 등록] 대신 방법 이름과 설명을 보인다. 청구서를 받아 송금하니 다음 청구가
   * 실패하지 않는다(결제수단 화면 «정기 결제 방법»과 같은 글). 없으면 카드 회사 그대로.
   */
  wireRegularMethod = null,
  /**
   * 유료 AI 실행 배너 (PW-2191 · screen-billing-overview.policy.md 「유료 AI 실행 배너」 행).
   * Starter·Growth 회사가 이번 달 AI 실행 횟수를 80% 이상 썼거나 다 썼을 때만 채운다.
   * 모양·필드는 `recordingBanner` 와 같고, 둘 다 있으면 녹음 → AI 순으로 쌓는다.
   */
  aiRunsBanner = null,
  /**
   * 체험 (PW-1025 · spec-billing.md §2.7.5). 유효한 체험일 때만 채운다 — `null` 이면 배너를
   * 그리지 않는다. 체험이 끝났는데 정리 배치 전이면 앱이 `null` 로 넘겨 Free 처럼 보이게 한다.
   *
   * `{ source: 'signup' | 'ops', endDate: 'YYYY-MM-DD', daysLeft, seatCap }`
   * - `daysLeft` — 종료일까지 남은 날(오늘이 종료일이면 0). 14 이하 앰버, 3 이하 D-n. 서버가 센다
   * - `seatCap` — 넘어도 막지 않는다. 넘으면 한 줄 안내만 붙인다
   */
  trial = null,
  onNavigateContactSales,
  onNavigateMethods,
  onNavigatePlans,
  onNavigateMembers,
  /**
   * 잠금 배너의 「구성원 명부 내보내기 →」 (PW-1618). 잠겨도 열리는 구성원 설정의
   * 명부 내보내기로 보낸다. 넘기지 않으면 링크를 그리지 않는다. 갱신 권한과 무관하게
   * 보인다 — 내보내기는 결제 담당이 아니어도 할 수 있다.
   */
  onNavigateExport,
  onNavigateHistory,
  onUndoCancel,
  onCancelPeriodEnd,
  onCancelRefund,
  /**
   * 고객지원으로 받은 청약철회 요청이 고객의 답을 기다린다 (pivit-work PW-2532).
   * `{ receivedAt, requesterName, confirmBy, amount, paidTotal, ended? }` — 표시용 글자는 앱이 만들어 넘긴다.
   * `ended` = 확정 기한보다 해지일이 먼저 와 구독이 이미 끝났다 — Free 화면에도 띠를 그린다(pivit-work PW-2532 ·
   * cancellation-refund-policy §4.2 2026-11-07 덧붙임).
   */
  coolingOffRequest = null,
  /** [확정] — 약속을 돌려준다. 거부하면 창을 연 채 둔다. */
  onConfirmCoolingOff,
  /** 미납(past_due) 구독의 무환불 즉시 해지 (PW-1619). 해지 창이 미납일 때 이것 하나만 보인다. */
  onCancelPastDue,
  /**
   * 베타 출시 혜택 단가 줄 (pivit-work PW-2360 · screen-billing-overview «(출시 혜택)» 행). 유료 정가 월간 구독이
   * 혜택 기간 안이고 보유 단가가 월간 정가보다 낮을 때만 앱이 채운다. `{ until: 'YYYY-MM-DD', monthlyListPrice }`
   */
  launchBenefit = null,
  /**
   * 요금 인상 통지 (PW-2360 · «(PW-1426)» 띠·동의 창 행). 띠를 보일 때만 앱이 채운다.
   * `{ planLabel, chargeDate, benefitEndDate | null, oldUnitPrice, newUnitPrice, consented, estimatedAmount }`
   * 동의 창은 앱이 연다(`priceChangeOpen`) — 메일 링크(`?priceChange=`)로 와도 같은 창이 열린다.
   */
  priceChange = null,
  /**
   * 즉시 해지·환불이 끝나지 않았다 `{ status: 'processing' | 'failed', amount, editAccount? }` (pivit-work PW-2476) — 처리 중 앰버·실패 빨강 띠,
   * `editAccount: { actionLabel, onAction }` 이 오면 처리 중 띠에 [계좌 고치기](회사 통장 송금 환불 · 계좌 없음 · PW-3272),
   * 버튼·정가 인상 띠 숨김, 다음 청구 카드 보류 줄. 없으면 null.
   */
  cancelRefund = null,
  /**
   * 출시 혜택이 끝나는 인상 청구일이 다음 청구일이다 `{ chargeDate, newUnitPrice, consented: boolean | null }` (pivit-work PW-2647).
   * 금액(`subscription.periodAmount`)·단가 줄은 앱이 월간 정가로 센 값을 넘긴다. 카드 아래 한 줄 — 동의 전 앰버 / 동의 뒤 초록.
   * `consented` 가 null 이면(통지를 못 읽어 모름) 동의 여부와 무관하게 맞는 앰버 한 줄(PW-2647 · overview §5 11-09 정정). 띠(`priceChange`)와 따로 온다 — 띠가 없어도 카드는 그린다.
   */
  launchBenefitNext = null,
  priceChangeOpen = false,
  priceChangeSaving = false,
  onOpenPriceChange,
  onClosePriceChange,
  /** [변경된 요금에 동의] — 창 본문에 보인 글을 그대로 넘긴다(서버가 «그때 보인 문안»으로 남긴다). */
  onConsentPriceChange,
  /**
   * 가격이 정해지기 전이라 새 가격에 동의를 막을 때 그 이유 글 (pivit-work PW-3291). 있으면 요금 변경 창의
   * [변경된 요금에 동의]를 끄고 마우스를 올리면 띄운다 — 금액이 가려진 글에 동의가 남지 않게.
   */
  newPaymentBlockedHint = null,
  /**
   * 요금제 변경 뒤의 상태 (pivit-work PW-2475 · 서버 구독 응답 값 그대로) —
   * `{ scheduled: { interval: 'annual'|'monthly', seatPrice } | null,
   *    carriedDiff: { from, to, changedOn, days, amount } | null,
   *    withdrawal: { status: 'processing'|'failed', amount, fromPlanLabel } | null }`.
   * `scheduled` 면 「다음 청구」를 새 주기 1기간분으로 말하고(금액 `periodAmount` 는 서버가 이미 새 주기·넘어간 차액 합계),
   * `withdrawal` 이면 업그레이드 철회 처리 중·실패 띠를 그리고 [업그레이드]·[좌석·플랜 변경]·[구독 해지]·요금 변경 띠를 숨긴다.
   */
  planChange = null,
  /** 해지 창 견적(환불·업그레이드 철회)을 아직 받는 중 — ⓒ 자리에 불러오는 중 표시 (overview §5). */
  refundQuoteLoading = false,
  /**
   * [구독 해지] 창이 열릴 때 (pivit-work PW-2524 · overview §5 «해지 방식 선택 모달 진입») — 앱이 환불 견적을 다시 불러온다.
   * 화면을 띄워 둔 채 달이 넘어가면 처음 받은 금액이 낡는다. 받는 동안은 `refundQuoteLoading` 으로 ⓑ·ⓒ 자리에 불러오는 중.
   */
  onOpenCancel,
  /**
   * [업그레이드 철회] — 약속을 돌려준다. 성공하면 창을 닫고, 거부하면 창을 연 채 둔다(앱이 토스트·사유를 띄운다).
   * 사유(조건이 깨짐)는 `withdrawBlockedMessage` 로 받는다.
   */
  onWithdrawUpgrade,
  withdrawBlockedMessage = null,
  /**
   * 이용 정지 (pivit-work PW-2549 · overview «이용 정지 배너»·«정지 중 플랜 카드» 행) — 구독이 «이용 정지»일 때만 앱이
   * `{ since: 'YYYY-MM-DD' }`(정지된 날)를 넘긴다. 있으면 빨간 정지 배너, 상태 배지 «이용 정지», 단가 줄 «결제된 기간 없음»,
   * 「다음 청구」 카드와 [업그레이드]·[좌석·플랜 변경]·[결제수단 갱신]·[구독 해지]를 그리지 않는다. 결제는 배너의
   * [결제하고 다시 이용하기](`onNavigatePlans`) 하나다.
   */
  suspension = null,
  /**
   * 이용 정지 회사의 해지 신청 (pivit-work PW-2550) — 서버 구독 응답 그대로 `{ status: 'pending' | 'rejected', requestedAt, rejectReason }`
   * 또는 `null`. 접수됨이면 앰버 카드 + [해지 신청 취소]·배너의 [해지 신청] 감춤, 반려됨이면 빨간 테두리 카드.
   */
  cancellationRequest = null,
  /** 해지 신청 상태를 못 불러왔다 — 카드를 그리지 않고 배너의 [해지 신청]을 잠근다(상태를 모른 채 두 번 받지 않는다). */
  cancellationRequestUnavailable = false,
  /** 해지 사유 글자 수 상한 — 앱이 서버와 같은 한도를 넘긴다. */
  cancellationReasonMaxLength,
  /** [고객지원 문의] — 앱이 문의하기 화면으로 보낸다. */
  onContactSupport,
  /** 해지 신청 창의 [해지 신청] `(reason) => Promise` — 끝나면 창을 닫고, 거부(throw)하면 창을 연 채 버튼만 돌아온다. */
  onRequestCancellation,
  /** 신청 취소 창의 [신청 취소] `() => Promise` — 위와 같다. */
  onWithdrawCancellationRequest,
  /**
   * «전자결재 · 휴가 패키지» (pivit-work PW-2782) — 서버 `GET billing/addons`. `null`(판매 전 · 못 불러옴)이면 줄을 그리지 않는다.
   * `addonNextCharge` 는 구독 응답의 다음 청구 패키지 라인 — 있으면 「다음 청구」 금액에 이미 더해져 있다.
   */
  addon = null,
  addonNextCharge = null,
  /** 계약에 넣은 Hey, PV `{ monthly, months }` (pivit-work PW-3786) — 있으면 「다음 청구」 금액에 이미 더해져 있고 계산 줄 아래 따로 한 줄. */
  heyPvNextCharge = null,
  onManageAddon = () => {},
  /**
   * 판 맨 아래 버튼 줄의 [결제수단 관리 →] (pivit-work PW-3132). 안 넘기면 버튼을 그리지 않는다.
   * 결제 실패 띠의 [지금 갱신] 등이 쓰는 `onNavigateMethods` 와 같은 곳으로 보내도 된다 — 자리가 달라 따로 받는다.
   */
  onManageMethods,
  /**
   * 이번 달 녹음 사용량 구역 (PW-1023 · PW-3132 에서 판 안으로) — 앱이 문장까지 만들어 넘긴다. `null` 이면 구역을 그리지 않는다.
   * `{ title, status: 'ok'|'warning'|'over', statusText, unlimitedText, summary, percent, simulate: { label, onClick } | null }`
   */
  usage = null,
}) {
  const [expectedDraft, setExpectedDraft] = useState(null);
  const expectedSeats = nextPeriodSeats?.state !== 'open' ? 0
    : expectedDraft == null ? nextPeriodSeats.saved : Number(expectedDraft || 0);
  const seatPreview = nextPeriodSeats?.state === 'open' ? nextPeriodSeats.preview(expectedSeats) : null;
  const labels = mergeLabels(providedLabels);
  const hideEdit = editHidden && !canEdit;
  // «결제 담당자에게 문의하세요»는 꺼진 버튼의 까닭이라, 버튼을 숨기면 함께 뺀다
  const showNoPerm = !canEdit && !editHidden;
  const EditBtn = hideEdit ? NoBtn : Btn;
  const [cancelOpen, setCancelOpen] = useState(false); // 해지 방식 선택 모달
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [refundBusy, setRefundBusy] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const anyCancelBusy = cancelBusy || refundBusy || withdrawBusy;
  const [coolingOffOpen, setCoolingOffOpen] = useState(false);
  const [coolingOffBusy, setCoolingOffBusy] = useState(false);
  const priceChangeBodyRef = useRef(null);
  // 해지 신청 창 (PW-2550) — 'request' | 'withdraw' | null
  const [cancelReqModal, setCancelReqModal] = useState(null);
  const [cancelReqReason, setCancelReqReason] = useState('');
  const [cancelReqBusy, setCancelReqBusy] = useState(false);

  const sub = subscription;
  const quote = refundQuote;
  const statusLabel = labels.statusLabels[sub.status] || labels.statusLabels.free;
  // 이 구독이 실제로 내는 좌석당 월 단가 — 연간이면 연간 할인 단가 (PW-757).
  const planUnitPrice = sub.interval === 'annual' && plan.seatPriceAnnual != null
    ? plan.seatPriceAnnual
    : plan.seatPrice;
  const seatPct = plan.seatLimit
    ? Math.min(100, Math.round((sub.seats / plan.seatLimit) * 100))
    : null;
  // 좌석 한도 안내: Free 플랜에서만 세 단계 (pivit-work PW-2561 · screen-billing-overview §2)
  //   근접 = 상한×0.8 ≤ 활성 좌석 < 상한 · 도달 = 상한 · 초과 = 상한 초과
  //   종전엔 «≥ 상한×0.8» 하나라 이미 넘은 7 / 5 에도 «근접»이 나왔다.
  const isFreeCap = sub.planCode === 'free' && plan.seatLimit != null;
  const overLimit = isFreeCap && sub.seats > plan.seatLimit;
  const atLimit = isFreeCap && sub.seats === plan.seatLimit;
  const nearLimit = isFreeCap && sub.seats >= plan.seatLimit * 0.8 && sub.seats < plan.seatLimit;

  // 협의 단가 계약 (PW-344 ⑤). 값은 전부 **서버 재계산값**이며 화면이 산식을 갖지 않는다.
  const contractUnderMin = Boolean(contract) && sub.seats < contract.minSeats;
  const contractOverSeats = contract?.overageSeats ?? 0;
  const contractOverageUnit = contract
    ? (contract.overageSeatPrice ?? contract.seatPrice)
    : 0;
  // D-30 부터는 재협의 알림 구간이다. 만료돼도 구독은 **끊기지 않고** 동일 단가로
  // 자동 갱신된다 — 갱신 실패가 곧 이 카드가 없애려는 미과금 상태다.
  const contractRenewSoon =
    Boolean(contract) && contract.daysUntilContractEnd <= 30;

  // 체험 (PW-1025) — 만료 임박 기준은 사전 알림 14·3·0일과 같다.
  const trialSoon = Boolean(trial) && trial.daysLeft <= 14;
  const trialOverCap = Boolean(trial) && trial.seatCap != null && sub.seats > trial.seatCap;

  const openCancel = () => { setCancelOpen(true); onOpenCancel?.(); };
  // 기간말 해지 예약 · 결제 실패 해지도 즉시 해지·환불과 같이 — 요청이 끝난 뒤 닫고, 앱이 false 를 돌려주면(실패) 창을 연 채 둔다(pivit-work PW-4085)
  const runAndClose = async (action) => {
    if (anyCancelBusy) return;
    setCancelBusy(true);
    try {
      const ok = await action?.();
      if (ok !== false) setCancelOpen(false);
    } finally {
      setCancelBusy(false);
    }
  };
  const handlePeriodEnd = () => runAndClose(onCancelPeriodEnd);
  // 즉시 해지·환불 (overview §5 · PW-2476) — 진행 중엔 다시 못 누르고(환불은 1건), 요청이 실패하면 창을 연 채 버튼만 돌아온다.
  // 앱이 약속을 돌려주지 않으면(옛 연결) 종전처럼 바로 닫는다.
  const handleRefund = async () => {
    if (anyCancelBusy) return;
    setRefundBusy(true);
    try {
      await onCancelRefund?.();
      setCancelOpen(false);
    } catch {
      /* 앱이 오류 토스트를 띄운다 — 창은 그대로 */
    } finally {
      setRefundBusy(false);
    }
  };
  const handlePastDue = () => runAndClose(onCancelPastDue);
  // 업그레이드 철회 (PW-2475 · overview §4 ⓒ · §5) — 진행 중엔 다시 못 누르고(환불은 1건), 실패하면 창을 연 채 둔다.
  const handleWithdraw = async () => {
    if (anyCancelBusy || !onWithdrawUpgrade) return;
    setWithdrawBusy(true);
    try {
      await onWithdrawUpgrade();
      setCancelOpen(false);
    } catch {
      /* 앱이 토스트·사유를 띄운다 — 창은 그대로 */
    } finally {
      setWithdrawBusy(false);
    }
  };
  // 청약철회 확정 (PW-2532) — 진행 중엔 다시 못 누르고(환불은 1건), 실패하면 창을 연 채 둔다.
  const handleConfirmCoolingOff = async () => {
    if (coolingOffBusy) return;
    setCoolingOffBusy(true);
    try {
      await onConfirmCoolingOff?.();
      setCoolingOffOpen(false);
    } catch {
      /* 앱이 토스트를 띄운다 — 창은 그대로 */
    } finally {
      setCoolingOffBusy(false);
    }
  };
  const withdrawal = planChange?.withdrawal ?? null;
  // 즉시 해지·환불이 끝나지 않았다 (PW-2476 · overview §2) — 구독은 «구독 중» 그대로, 해지가 이미 요청된 구독이라 해지 예약과
  // 같이 다룬다: [업그레이드]·[좌석·플랜 변경]·[구독 해지]·정가 인상 안내 띠를 그리지 않는다. 업그레이드 철회와 같은 자리다.
  const refundOpen = cancelRefund && (sub.status === 'active' || sub.status === 'past_due') ? cancelRefund : null;
  const holding = Boolean(withdrawal || refundOpen);
  const coolingOff = coolingOffRequest && !refundOpen &&
    ((sub.status === 'active' && sub.cancelAtPeriodEnd) || coolingOffRequest.ended) ? coolingOffRequest : null;
  // Free 요금제는 상태가 «이용 중»으로 와도 청구가 없다 — 다음 청구·결제수단 칸, 해지·좌석 변경을 그리지 않는다
  // (기획 시안의 Free 는 그 칸들이 없다 · overview §2 «다음 청구일» 행 Free 제외 · pivit-work PW-2476).
  const isFree = sub.planCode === 'free';
  const scheduled = sub.status === 'active' ? (planChange?.scheduled ?? null) : null;
  const carriedDiff = sub.status === 'active' && !sub.cancelAtPeriodEnd ? (planChange?.carriedDiff ?? null) : null;
  // 기간말 해지를 예약했으면 다음 청구가 없다 — 「다음 청구」 칸은 두고 금액 대신 안내 두 줄만 (pivit-work PW-4451 · overview §2).
  // 결제 실패는 미납 청구서를 보이는 칸이라 그대로다.
  const noNextBilling = sub.status === 'active' && Boolean(sub.cancelAtPeriodEnd);
  // 환불이 끝나는 대로 이용이 끝나거나(즉시 해지·환불) 이미 마지막 날이 지났으면(업그레이드 철회) «…까지 이용» 대신 보류 안내
  const noNextBillingHold = refundOpen ? labels.cancelRefundHoldNote : withdrawal?.holdingRenewal ? labels.withdrawHoldNote : null;
  const noNextBillingUntil = noNextBilling ? labels.noNextBillingUntil(sub.nextBillingAt) : '';
  const withdrawQuote = quote.upgradeWithdrawal ?? null;
  const [, nextMonth, nextDate] = sub.nextBillingAt
    ? String(sub.nextBillingAt).split('-').map(Number)
    : [0, 0, 0];
  // 미납이어도 해지는 된다 — 환불 없이 바로 끝난다(PW-1619). 기간말 예약은 미납 구독에선
  // 기간이 끝나도 닫히지 않아 고르지 못하게 한다.
  const pastDue = sub.status === 'past_due';
  // 업그레이드 철회가 끝나지 않은 동안은 요금제가 곧 바뀌는 구독이라 해지·변경 버튼을 숨긴다(overview §2 · PW-2475).
  // 조회 전용(hr_admin)에게도 숨기지 않고 비활성으로 보인다 — 다른 편집 버튼과 같다(overview §2 «hr_admin 처리» · §6 · PW-2476).
  // 해지 방식 선택 · 청약철회 확정 · 정가 인상 동의 창 첫 줄의 좌석 수 — 연간 «이용 중»(해지 예약 중 포함)은 구독 현황
  // «구매한 좌석» 칸과 같은 값, 그 밖(월간 · 결제 실패)은 활성 구성원 수(pivit-work PW-4085 · overview §4 «해지 방식 선택 모달 — 첫 줄»)
  const seatLinePurchased = sub.interval === 'annual' && sub.status === 'active' ? (annualSeats?.purchased ?? null) : null;
  const showCancel = !holding && !isFree && ((sub.status === 'active' && !sub.cancelAtPeriodEnd) || pastDue);
  // 운영 «중도 해지 인정»이 열린 연간 구독 (pivit-work PW-3503) — 견적이 인정을 실어 온다. 해지 예약 배너의 [즉시 해지·환불]이 여기에 걸린다.
  const midtermOpen = Boolean(refundQuote?.midterm) && refundQuote?.eligible === true;
  // 이용 정지 (PW-2549·PW-2550) — 상태를 못 불러왔으면 신청 카드를 그리지 않는다.
  const suspended = Boolean(suspension);
  const cancelReqKnown = suspended && !cancellationRequestUnavailable;
  const cancelReqPending = cancelReqKnown && cancellationRequest?.status === 'pending';
  const cancelReqRejected = cancelReqKnown && cancellationRequest?.status === 'rejected';
  // 창의 [해지 신청]·[신청 취소] — 도는 동안 다시 못 누르고, 앱이 거부하면 창을 연 채 버튼만 돌아온다.
  const runCancelRequest = async (action) => {
    if (cancelReqBusy || !action) return;
    setCancelReqBusy(true);
    try {
      await action();
      setCancelReqModal(null);
    } catch {
      /* 앱이 토스트를 띄운다 — 창은 그대로 */
    } finally {
      setCancelReqBusy(false);
    }
  };

  // 이용 정지 띠 글 — 첫 문장이 설명, 나머지(다시 이용하는 법 · 해지 신청)가 «고치는 법» (시안 A5).
  const suspendedSentences = suspended ? sentences(labels.suspendedDesc(suspension.since)) : [];
  // 다음 청구 칸 · 결제수단 칸 — 이용 정지면 결제수단 칸만 (청구가 없다 · PW-2549)
  const showMoney = ((sub.status === 'active' || sub.status === 'past_due') && !isFree) || suspended;
  const seatBarColor = seatPct >= 100 ? 'var(--utility-error-500)' : nearLimit ? 'var(--utility-warning-500)' : 'var(--bg-brand-solid)';

  return (
    <BillingPage width={BILLING_PAGE_WIDTH.overview} testId="billing-overview">
      <BillingPageHead
        title={labels.pageTitle}
        titleAside={titleHelp}
        description={[labels.pageSubtitle]}
        actions={!canEdit && <StatusBadge className="ono-done-badge" tone="neutral">{labels.viewOnly}</StatusBadge>}
      />

      {/* 이용 정지 띠 (pivit-work PW-2549·PW-2550 · overview «이용 정지 배너» 행). 화면 맨 위 앱 공통 띠는 따로 남는다(정책서 58줄).
          버튼 순서는 기획 시안대로 [고객지원 문의] · [해지 신청](접수 중이면 감춤 · 결제 권한 없음·상태 모름이면 잠금) · [결제하고 다시 이용하기] */}
      {suspended && (
        <BillingNotice
          tone="bad"
          icon={<LockGlyph size={ICON} />}
          testId="billing-suspended-banner"
          role="status"
          title={labels.suspendedTitle}
          lines={suspendedSentences.slice(0, 1)}
          fix={[...suspendedSentences.slice(1), showNoPerm && labels.suspendedNoPerm]}
          actions={<>
            <Btn kind="secondary" onClick={onContactSupport}>{labels.suspendedContactSupport}</Btn>
            {!cancelReqPending && (
              <EditBtn kind="secondary" disabled={!canEdit || !cancelReqKnown}
                onClick={() => { setCancelReqReason(''); setCancelReqModal('request'); }}>
                {labels.suspendedRequestCancel}
              </EditBtn>
            )}
            {/* 정지를 푸는 주 동작이라 초록(시안 A5) */}
            <EditBtn kind="primary" onClick={onNavigatePlans} disabled={!canEdit}>{labels.suspendedPay}</EditBtn>
          </>}
        />
      )}

      {/* 해지 신청 접수 띠 (PW-2550 · overview «해지 신청 접수 Card») */}
      {cancelReqPending && (
        <BillingNotice
          tone="warn"
          icon={<ClockGlyph size={ICON} />}
          testId="billing-cancel-request-pending"
          role="status"
          title={labels.cancelRequestPendingTitle(cancellationRequest.requestedAt)}
          lines={sentences(labels.cancelRequestPendingDesc)}
          actions={!hideEdit && (
            <Btn kind="secondary" onClick={() => setCancelReqModal('withdraw')} disabled={!canEdit}>
              {labels.cancelRequestWithdraw}
            </Btn>
          )}
        />
      )}

      {/* 해지 신청 반려 띠 (PW-2550 · overview «해지 신청 반려 Card») */}
      {cancelReqRejected && (
        <BillingNotice
          tone="bad"
          icon={<AlertCircleGlyph size={ICON} />}
          testId="billing-cancel-request-rejected"
          role="status"
          title={labels.cancelRequestRejectedTitle(cancellationRequest.rejectReason ?? '')}
          lines={sentences(labels.cancelRequestRejectedDesc)}
          actions={<Btn kind="secondary" onClick={onContactSupport}>{labels.suspendedContactSupport}</Btn>}
        />
      )}

      {/* 결제 방법 띠 (pivit-work PW-3272 · overview policy «입금 대기 띠» · «초과 갱신 띠» 행) — 문구는 앱이 상태마다 만든다 */}
      {paymentBanners.map((b) => (
        <BillingNotice
          key={b.key}
          tone={b.tone === 'warn' ? 'warn' : 'info'}
          icon={b.tone === 'warn' ? <AlertTriangleGlyph size={ICON} /> : <InfoGlyph size={ICON} />}
          testId={b.testId}
          role="status"
          title={b.title}
          lines={sentences(b.body)}
          fix={[showNoPerm && b.noPermText]}
          actions={b.actionLabel && !hideEdit && (
            <Btn kind="secondary" onClick={b.onAction} disabled={!canEdit}>{b.actionLabel}</Btn>
          )}
        />
      ))}

      {/* 결제 실패(Dunning) 띠 — 유예가 지나 잠겼으면 잠금 문구 + [구성원 명부 내보내기 →] */}
      {sub.status === 'past_due' && (
        <BillingNotice
          tone="bad"
          icon={<AlertTriangleGlyph size={ICON} />}
          title={<span data-testid="billing-dunning-title">{sub.locked ? labels.lockedTitle : labels.dunningTitle}</span>}
          lines={[
            ...sentences(sub.locked ? labels.lockedDesc : labels.dunningDesc(sub.graceUntil)),
            // 명부 내보내기는 전처럼 설명 아래 링크 자리 — 오른쪽 버튼 줄에는 [지금 갱신] 하나만(버튼 순서 그대로)
            sub.locked && onNavigateExport && (
              <LinkButton data-testid="billing-locked-export" onClick={onNavigateExport}>
                {labels.lockedExportLink}
              </LinkButton>
            ),
          ]}
          fix={[showNoPerm && labels.dunningNoPerm]}
          actions={!hideEdit && (dunningDeposit
            // 계좌로 내는 회사 — [지금 갱신] 대신 [입금 안내 보기](같은 통장 · 같은 금액 · overview policy 166행 · PW-3272)
            ? <Btn kind="danger-ghost" onClick={dunningDeposit.onAction} disabled={!canEdit}>{dunningDeposit.actionLabel}</Btn>
            : <Btn kind="danger-ghost" onClick={onNavigateMethods} disabled={!canEdit}>{labels.dunningAction}</Btn>)}
        />
      )}

      {/* 미납 띠 (pivit-work PW-2526) — 해지됐지만 결제되지 않은 청구서가 남음 */}
      {arrears && (
        <BillingNotice
          tone="bad"
          icon={<AlertTriangleGlyph size={ICON} />}
          testId="billing-arrears-band"
          title={labels.arrearsTitle}
          lines={sentences(labels.arrearsDesc(arrears.billedOn, arrears.amount))}
          fix={[showNoPerm && labels.arrearsNoPerm]}
          actions={!hideEdit && <Btn kind="danger-ghost" onClick={onNavigateMethods} disabled={!canEdit}>{labels.arrearsAction}</Btn>}
        />
      )}

      {/* «청약철회를 확정해 주세요» 띠 (pivit-work PW-2532 · overview §4) — 해지 예약 띠 위.
          [확정]은 결제 권한자만 — 조회 전용은 띠만(다른 편집 버튼의 «비활성» 규칙과 다르다 · 정책 행 그대로) */}
      {coolingOff && (
        <BillingNotice
          tone="warn"
          icon={<AlertCircleGlyph size={ICON} />}
          testId="billing-cooling-off-banner"
          title={labels.coolingOffTitle}
          lines={sentences(labels.coolingOffDesc(coolingOff.receivedAt, coolingOff.confirmBy, coolingOff.amount, coolingOff.paidTotal))}
          actions={canEdit && (
            <Btn kind="secondary" onClick={() => setCoolingOffOpen(true)}>{labels.coolingOffAction}</Btn>
          )}
        />
      )}

      {/* 해지 예약 띠 — 고객지원 철회로 차액을 돌려받는 동안은 [해지 취소]가 없고 돌아간 뒤에 보인다(pivit-work PW-2532 · 시안 billing-app.jsx «!withdrawOpen»).
          운영 «중도 해지 인정»이 열려 있으면 안내 한 줄과 [즉시 해지·환불] — 같은 해지 창을 연다(pivit-work PW-3503 · overview §2 «[즉시 해지·환불] 버튼 — 해지 예약 배너»).
          즉시 해지·환불을 요청해 환불 처리 중이면 이 띠 대신 환불 처리 중 띠다(overview §4 같은 행). */}
      {sub.cancelAtPeriodEnd && sub.status === 'active' && !refundOpen && (
        <BillingNotice
          tone="warn"
          icon={<ClockGlyph size={ICON} />}
          testId="billing-cancel-reserved-banner"
          title={labels.cancelReservedTitle}
          lines={[
            ...sentences(labels.cancelReservedDesc(sub.nextBillingAt)),
            ...(midtermOpen && labels.midtermBannerLine ? [labels.midtermBannerLine] : []),
          ]}
          actions={!hideEdit && (!withdrawal || midtermOpen) && (
            <>
              {!withdrawal && <EditBtn kind="secondary" onClick={onUndoCancel} disabled={!canEdit}>{labels.undoCancel}</EditBtn>}
              {midtermOpen && (
                <EditBtn kind="danger" onClick={openCancel} disabled={!canEdit}>
                  {labels.midtermBannerAction}
                </EditBtn>
              )}
            </>
          )}
        />
      )}

      {/* 업그레이드 철회 처리 중·실패 띠 (pivit-work PW-2475 · overview §2) — 버튼 없음 */}
      {withdrawal && (withdrawal.status === 'failed' ? (
        <BillingNotice
          tone="bad"
          icon={<AlertTriangleGlyph size={ICON} />}
          title={<span data-testid="billing-withdrawal-failed">{labels.withdrawFailedTitle}</span>}
          lines={sentences(labels.withdrawFailedDesc(plan.label))}
        />
      ) : (
        <BillingNotice
          tone="warn"
          icon={<ClockGlyph size={ICON} />}
          title={<span data-testid="billing-withdrawal-processing">{labels.withdrawingTitle}</span>}
          lines={sentences(labels.withdrawingDesc(withdrawal.amount, withdrawal.fromPlanLabel, plan.label))}
        />
      ))}

      {/* 즉시 해지·환불 처리 중·실패 띠 (pivit-work PW-2476 · overview §2) — 버튼 없음(회사 통장 송금 환불의 계좌가 없을 때만
          처리 중 띠에 [계좌 고치기] · PW-3272). 처리 중/실패는 앱이 청구 내역 환불 배지와 같은 기준으로 넘긴다 */}
      {refundOpen && (refundOpen.status === 'failed' ? (
        <BillingNotice
          tone="bad"
          icon={<AlertTriangleGlyph size={ICON} />}
          title={<span data-testid="billing-cancel-refund-failed">{labels.cancelRefundFailedTitle}</span>}
          lines={sentences(labels.cancelRefundFailedDesc)}
        />
      ) : (
        <BillingNotice
          tone="warn"
          icon={<ClockGlyph size={ICON} />}
          title={<span data-testid="billing-cancel-refund-processing">{labels.cancelRefundProcessingTitle}</span>}
          lines={sentences(labels.cancelRefundProcessingDesc(refundOpen.amount))}
          // 회사 통장 송금 결제의 환불인데 계좌가 아직 없다 — [계좌 고치기] (pivit-work PW-3272 · 정본 §4-5)
          actions={refundOpen.editAccount?.actionLabel && !hideEdit && (
            <EditBtn kind="secondary" onClick={refundOpen.editAccount.onAction} disabled={!canEdit}>
              <span data-testid="billing-cancel-refund-edit-account">{refundOpen.editAccount.actionLabel}</span>
            </EditBtn>
          )}
        />
      ))}

      {/* 체험 안내 띠 (PW-1025 §2.7.5) — 체험 중이면 항상. 베타(ops)와 기본 체험(signup)은 문구로 가른다.
          종료 14일 이내면 경고(정책서 «체험 만료 임박 강조» · 사전 알림 14·3·0일과 같은 기준), 그 밖에는 안내(시안 A2). */}
      {trial && (
        <BillingNotice
          tone={trialSoon ? 'warn' : 'info'}
          icon={<ClockGlyph size={ICON} />}
          testId="billing-trial-banner"
          role="status"
          title={labels.trialTitle(trial.source, plan.label, trial.endDate, trial.daysLeft)}
          lines={[
            ...sentences(labels.trialDesc),
            // 체험 좌석 상한 초과 — 정책서 «앰버» 한 줄
            trialOverCap && <span style={{ color: TONE_COLOR.warn }}>{labels.trialOverCap(trial.seatCap)}</span>,
          ]}
          fix={[showNoPerm && labels.trialNoPerm]}
          actions={!hideEdit && labels.trialAction && <Btn onClick={onNavigatePlans} disabled={!canEdit}>{labels.trialAction}</Btn>}
        />
      )}

      {/* 요금 변경 안내 띠 (PW-2360 · §3.2-D) — 동의 전 경고, 동의 뒤 안내 */}
      {priceChange && !priceChange.consented && !holding && (
        <UsageBanner
          banner={{
            title: labels.priceChangeTitle,
            body: `${priceChange.benefitEndDate ? `${labels.priceChangeReason(priceChange.benefitEndDate)} ` : ''}${labels.priceChangeBody(
              priceChange.planLabel, priceChange.chargeDate, priceChange.oldUnitPrice, priceChange.newUnitPrice)}`,
            actionLabel: labels.priceChangeAction,
            actionKind: 'primary',
            onAction: onOpenPriceChange,
            noPermText: labels.priceChangeNoPerm,
          }}
          canEdit={canEdit}
          editHidden={editHidden}
          testId="billing-price-change-banner"
        />
      )}
      {priceChange && priceChange.consented && !holding && (
        <BillingNotice
          tone="info"
          icon={<CheckCircleGlyph size={ICON} />}
          testId="billing-price-change-consented"
          role="status"
          title={labels.priceChangeConsentedTitle(priceChange.chargeDate, priceChange.newUnitPrice)}
        />
      )}

      {/* 녹음 풀 배너 (PW-1023) — 80%·소진. 다음 달 풀이 다시 차면 사라진다 */}
      <UsageBanner banner={recordingBanner} canEdit={canEdit} editHidden={editHidden} testId="billing-recording-banner" />
      {/* 유료 AI 실행 배너 (PW-2191) — 녹음 배너 바로 아래, 같은 모양 */}
      <UsageBanner banner={aiRunsBanner} canEdit={canEdit} editHidden={editHidden} testId="billing-ai-runs-banner" />

      {/* 요금제 판 — 흰 판 하나, 안은 가는 선 구역: 요금제 → 좌석 → 애드온 → 다음 청구·결제수단 → 녹음 → 버튼 줄 */}
      <Panel testId="billing-plan-panel">
        {/* ① 요금제 */}
        <Panel.Section>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-lg)', flexWrap: 'wrap' }}>
            <div style={{ ...COL, flex: '1 1 320px', gap: 'var(--spacing-xs)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', flexWrap: 'wrap' }}>
                <h2 className="okr-s-title" style={{ margin: 0 }}>{plan.label}</h2>
                <StatusBadge className="ono-done-badge" tone={STATUS_TONE[sub.status] || 'neutral'}>{statusLabel}</StatusBadge>
                {/* 청구 단가가 플랜 정가와 다른 이유를 한눈에 말한다 (PW-344 ⑤). */}
                {contract && <StatusBadge className="ono-done-badge" tone="accent">{labels.contractBadge}</StatusBadge>}
                {/* 해지를 예약했으면 첫 정기결제가 없다 (pivit-work PW-4451) */}
                {sub.status === 'active' && !noNextBilling && sub.firstCycle && sub.anchorDay != null
                  && sub.firstCycleDaysLeft != null && (
                  <span data-testid="billing-first-cycle-badge">
                    <StatusBadge className="ono-done-badge" tone="accent">{labels.firstCycleBadge(sub.firstCycleDaysLeft, sub.anchorDay)}</StatusBadge>
                  </span>
                )}
              </div>
              <p style={TEXT_SM}>
                {/* 플랜 카탈로그의 `seatPrice` 는 **시작가**이지 청구 단가가 아니다 —
                    협의 계약이면 계약 단가를 보여 준다. */}
                {sub.planCode === 'free'
                  ? labels.freeSeatPrice(plan.seatLimit)
                  : sub.status === 'trial'
                    ? labels.trialSeatPrice /* PW-1025 — 체험은 청구서를 만들지 않는다 */
                    : suspended
                      ? labels.suspendedSeatPrice /* PW-2549 — 정지는 청구서를 만들지 않는다 */
                      : labels.paidSeatPrice(contract ? contract.seatPrice : planUnitPrice)}
                {/* 베타 출시 혜택(PW-2360 · §2.7.3-A 4) — 청구 단가가 정가보다 낮은 이유와 끝난 뒤 단가 */}
                {launchBenefit && (
                  <span data-testid="billing-launch-benefit"
                    style={{ color: TONE_COLOR.brand, fontWeight: 700 }}>{labels.launchBenefitTag(launchBenefit.until)}</span>
                )}
              </p>
              {launchBenefit && (
                <p style={TEXT_XS}>{labels.launchBenefitAfter(launchBenefit.monthlyListPrice)}</p>
              )}
            </div>
            <div style={{ display: 'flex', gap: 'var(--spacing-md)', flex: 'none' }}>
              {/* 업그레이드 CTA: 다음 티어로 (동적 플랜명) */}
              {/* 체험 중에는 체험 배너의 [결제하고 계속 쓰기]가 대신한다 (PW-1025) */}
              {upgradeTargetLabel && !holding && !suspended && !arrears && !sub.cancelAtPeriodEnd && sub.status !== 'past_due' && sub.status !== 'trial' && (
                <EditBtn onClick={onNavigatePlans} disabled={!canEdit}>
                  {labels.upgradeCta(upgradeTargetLabel)}
                </EditBtn>
              )}
              {sub.status === 'active' && !isFree && !sub.cancelAtPeriodEnd && !holding && (
                <EditBtn kind="secondary" onClick={onNavigatePlans} disabled={!canEdit}>{labels.changePlan}</EditBtn>
              )}
              {/* [좌석 추가] — 연간 «이용 중» · 결제 권한자에게만(그 밖에는 버튼 없음 · overview policy §2 «연간 좌석 줄») */}
              {annualSeats && canEdit && onAddSeats && !sub.cancelAtPeriodEnd && !holding && (
                <Btn onClick={onAddSeats}>{labels.annualSeatsAdd}</Btn>
              )}
              {sub.status === 'past_due' && (dunningDeposit
                // 계좌로 내는 회사 — 결제 실패 띠와 같게 [결제수단 갱신] 대신 [입금 안내 보기] (PW-3272)
                ? <EditBtn onClick={dunningDeposit.onAction} disabled={!canEdit}>{dunningDeposit.actionLabel}</EditBtn>
                : <EditBtn onClick={onNavigateMethods} disabled={!canEdit}>{labels.updateMethod}</EditBtn>
              )}
              {arrears && (
                <EditBtn onClick={onNavigateMethods} disabled={!canEdit}>{labels.arrearsAction}</EditBtn>
              )}
            </div>
          </div>
        </Panel.Section>

        {/* ② 활성 좌석 — «활성 좌석 · N명» 한 줄 + 아래 설명과 [구성원 관리] 한 줄 */}
        <Panel.Section testId="billing-seat-section">
          <Stack gap="md">
            {/* 연간 좌석 줄 (pivit-work PW-3506) — 게이지 대신 고정 이름의 네 칸. 아래 협의 계약 정보와 같은 격자 · 같은 글 */}
            {annualSeats && (
              <>
                <div data-testid="billing-annual-seats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 'var(--spacing-lg)' }}>
                  {[
                    [labels.annualSeatsPurchased, seatNum(annualSeats.purchased)],
                    [labels.annualSeatsUsed, seatNum(annualSeats.used)],
                    [labels.annualSeatsVacant, annualSeats.pendingInvites > 0
                      ? labels.annualSeatsVacantWithPending(annualSeats.vacant, annualSeats.pendingInvites)
                      : seatNum(annualSeats.vacant)],
                    [labels.annualSeatsContractEnd, annualSeats.contractEnd],
                  ].map(([k, v]) => (
                    <div key={k} style={COL}>
                      <span style={TEXT_XS}>{k}</span>
                      <span style={{ ...TEXT_SM, fontWeight: 700, color: 'var(--text-primary)' }}>{v}</span>
                    </div>
                  ))}
                </div>
                {annualSeats.vacant > 0 ? (
                  <p data-testid="billing-annual-seats-note" style={TEXT_XS}>{labels.annualSeatsVacantNote}</p>
                ) : (
                  <p data-testid="billing-annual-seats-note" role="status" style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>{labels.annualSeatsFullNote}</p>
                )}
                {annualSeatsHold && (
                  <p data-testid="billing-annual-seats-hold" style={TEXT_XS}>
                    {annualSeatsHold.note}{' '}
                    <LinkButton onClick={annualSeatsHold.onAction}>{annualSeatsHold.actionLabel}</LinkButton>
                  </p>
                )}
              </>
            )}
            {!annualSeats && (
            <div style={ROW}>
              <span style={ROW_KEY}>
                {labels.activeSeats}
                <Tooltip content={labels.seatsTooltip}>
                  <span style={{ display: 'flex', cursor: 'help', color: 'var(--text-tertiary)' }}><InfoGlyph size={14} /></span>
                </Tooltip>
              </span>
              <span style={ROW_VALUE}>
                {/* Free: 사용/상한 표기, 유료 티어: 사용 좌석만 표기 */}
                {plan.seatLimit
                  ? labels.seatsFreeCount(sub.seats, plan.seatLimit)
                  : labels.seatsPaidCount(sub.seats)}
              </span>
            </div>
            )}
            {plan.seatLimit && (
              <div style={BAR}><div style={barFill(seatPct, seatBarColor)} /></div>
            )}
            {seatFreeNote && <p data-testid="billing-seat-free-note" style={TEXT_XS}>{seatFreeNote}</p>}
            {/* 좌석 한도 근접 경고: Free에서만 — 상한 미만일 때만 */}
            {nearLimit && (
              <p style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>{labels.nearLimitWarning}</p>
            )}
            {/* 좌석 한도 도달·초과: Free에서만 — 머리 문구는 어드민 구성원 좌석 요약 줄과 같다 (PW-2561) */}
            {(atLimit || overLimit) && (
              <p data-testid="billing-seat-cap-notice" role="status" style={{ ...TEXT_XS, color: TONE_COLOR.bad }}>
                <b>{labels.seatCapTitle}</b>
                {' · '}
                {overLimit ? labels.seatCapOverDesc(sub.seats, plan.seatLimit) : labels.seatCapReachedDesc}
              </p>
            )}
            {/* 협의 단가 계약 정보 (PW-344 ⑤) — 정가 플랜에는 이 블록이 아예 없다. */}
            {contract && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 'var(--spacing-lg)' }}>
                {[
                  [labels.contractSeatsLabel, labels.contractSeatsValue(contract.minSeats, contract.maxSeats), labels.contractMinNote(contract.minSeats)],
                  [labels.contractPeriodLabel, spanText(contract.contractStart, contract.contractEnd), noNextBilling ? null : labels.contractPeriodNote],
                  [labels.contractBilledSeatsLabel, labels.contractBilledSeatsValue(contract.billedSeats),
                    labels.contractBilledSeatsNote(contract.billedSeats - contractOverSeats, contractOverSeats, contractUnderMin)],
                ].map(([k, v, note]) => (
                  <div key={k} style={COL}>
                    <span style={TEXT_XS}>{k}</span>
                    <span style={{ ...TEXT_SM, fontWeight: 700, color: 'var(--text-primary)' }}>{v}</span>
                    {note && <span style={TEXT_XS}>{note}</span>}
                  </div>
                ))}
              </div>
            )}
            {/* 계약 좌석 상한 초과 — **차단하지 않는다.** 협의 계약 고객은 이미 결제 중이라
                Free 좌석 상한 게이팅과 경로가 다르다. */}
            {contractOverSeats > 0 && (
              <BillingInlineNote icon={<AlertTriangleGlyph size={14} />}>
                {labels.contractOverMaxNotice(contract.maxSeats, contractOverSeats, contractOverageUnit)}
              </BillingInlineNote>
            )}
            {/* 약정 최소 좌석 미만 — 구성원을 줄였는데 금액이 그대로인 이유를 화면이 밝힌다.
                없으면 그 질문이 문의로 온다. */}
            {contractUnderMin && (
              <p style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>{labels.contractUnderMinNotice(sub.seats, contract.minSeats)}</p>
            )}
            {/* 계약 만료 임박 — 만료를 「종료」로 읽히게 쓰지 않는다. */}
            {/* 해지를 예약했으면 갱신되지 않는다 — 위 해지 예약 띠만 (overview §2 «재계약 안내 띠» · pivit-work PW-4451) */}
            {contractRenewSoon && !noNextBilling && (
              <div style={ROW}>
                <BillingInlineNote icon={<InfoGlyph size={14} />}>
                  {/* 갱신 견적에 동의했으면 새 조건 시작일을 보인다(PW-3852). 카드로 갱신 청구서를 낸 뒤 동의한 회사(PW-3870)는 시작일이 오지 않아 종전 문구 */}
                  {contract.renewalAgreedStart
                    ? labels.contractRenewAgreedNotice(Math.max(0, contract.daysUntilContractEnd), contract.renewalAgreedStart)
                    : labels.contractRenewSoonNotice(Math.max(0, contract.daysUntilContractEnd))}
                </BillingInlineNote>
                {!hideEdit && (
                  <span style={PUSH_RIGHT}>
                    <LinkButton onClick={onNavigateContactSales} disabled={!canEdit}>{labels.contractContactSales}</LinkButton>
                  </span>
                )}
              </div>
            )}
            {/* 좌석 조정 동선 안내 */}
            <div style={ROW}>
              <span style={{ ...TEXT_XS, flex: '1 1 240px', minWidth: 0 }}>{annualSeats ? labels.annualSeatsAutoNote : labels.seatAutoNote}</span>
              <span style={PUSH_RIGHT}>
                <LinkButton onClick={onNavigateMembers}>{labels.manageMembers}</LinkButton>
              </span>
            </div>
          </Stack>
        </Panel.Section>

        {/* ③ 애드온 */}
        {addon?.onSale && (
          <AddonSection addon={addon} labels={labels} onManage={onManageAddon} />
        )}

        {/* ④ 다음 청구 · 기본 결제수단 (active/past_due) — 이용 정지면 결제수단 칸만 남고 「다음 청구」는 없다(청구가 없다 · PW-2549) */}
        {showMoney && (
          <Panel.Section testId="billing-money-section">
            {/* 이용 정지면 «다음 청구» 칸이 없어 결제수단 칸 하나만 판 폭 그대로(빈 왼쪽 칸 · 세로선 없음) */}
            <div style={suspended ? ONE_COL : TWO_COL}>
              {suspended ? null : (
                <div style={COL_LEFT}>
                  <span style={{ ...ROW_KEY }}>{labels.nextBillingLabel}</span>
                  {noNextBilling ? (<>
                    {/* 모양은 옆 「기본 결제수단」 칸의 이름 · 설명 두 줄과 같다 */}
                    <p data-testid="billing-no-next-billing" style={METHOD}>{labels.noNextBilling}</p>
                    {noNextBillingHold
                      ? <p data-testid="billing-no-next-billing-hold" style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>{noNextBillingHold}</p>
                      : noNextBillingUntil && <p data-testid="billing-no-next-billing-until" style={TEXT_SM}>{noNextBillingUntil}</p>}
                  </>) : (<>
                  <p style={AMOUNT}>{won(seatPreview ? seatPreview.amount : sub.periodAmount)}</p>
                  <p style={TEXT_SM}>
                    {/* 청구 주기 변경 예약이면 새 주기의 1기간분 — 그날 실제로 결제할 금액 (overview §2 · PW-2475) */}
                    {seatPreview ? seatPreview.line : scheduled
                      ? (scheduled.interval === 'annual'
                        ? labels.nextBillingSubScheduledAnnual(sub.nextBillingAt, scheduled.seats ?? sub.seats, scheduled.seatPrice)
                        : labels.nextBillingSubScheduledMonthly(sub.nextBillingAt, scheduled.seats ?? sub.seats, scheduled.seatPrice))
                      : labels.nextBillingSub(
                        sub.nextBillingAt,
                        contract ? contract.billedSeats : sub.seats,
                        contract ? contract.seatPrice : planUnitPrice,
                        sub.interval === 'annual' ? 12 : 1,
                      )}
                  </p>
                  {/* 갱신 청구서를 입금한 뒤 요금제를 바꾼 회사 — 위 날짜는 그다음 갱신일이고, 갱신일부터 1년은 입금한 청구서로 쓴다 (overview §2 «다음 청구일·예상 청구액» ⇒ · pivit-work PW-3869) */}
                  {labels.prepaidRenewalNextNote && (
                    <p data-testid="billing-prepaid-renewal-next-note" style={TEXT_SM}>{labels.prepaidRenewalNextNote}</p>
                  )}
                  {/* 연간 «이용 중» — 위 금액은 지금 쓰는 중 인원 예상액이라 퇴사하면 줄어 보인다. 갱신 때 다시 센다는 단서 (overview §2 «다음 청구일·예상 청구액» · pivit-work PW-3506 · David 2026-12-02 B). 해지 예약 · 청구 주기 변경 예약 · 결제 실패면 그리지 않는다. 즉시 해지·환불 처리 중 · 업그레이드 철회 보류(holding)는 갱신이 없고, 협의 약정 최소 좌석 밑이면 인원으로 다시 세지 않으므로 그리지 않는다 */}
                  {annualSeats && !nextPeriodSeats && sub.status === 'active' && !sub.cancelAtPeriodEnd && !scheduled && !holding && !contractUnderMin && (
                    <p data-testid="billing-annual-next-note" style={TEXT_XS}>{labels.annualSeatsNextNote}</p>
                  )}
                  {/* 계약에 넣은 Hey, PV — 좌석 줄과 따로 (위 금액에 이미 더해져 있다 · pivit-work PW-3786 · spec-billing §2.6.3) */}
                  {heyPvNextCharge && (
                    <p data-testid="billing-hey-pv-next-line" style={TEXT_SM}>
                      {labels.heyPvNextLine(heyPvNextCharge.monthly, heyPvNextCharge.months)}
                    </p>
                  )}
                  {/* 산 패키지 라인 — 같은 청구서에 붙어 함께 결제된다 (위 금액에 이미 더해져 있다 · PW-2782) */}
                  {addonNextCharge && (
                    <p data-testid="billing-addon-next-line" style={TEXT_SM}>
                      {labels.addonNextLine(seatPreview ? seatPreview.seats : addonNextCharge.seats, addonNextCharge.unitPrice, addonNextCharge.months)}
                    </p>
                  )}
                  {/* 넘어간 요금제 변경 차액 — 같은 청구서에 붙어 함께 결제된다 (위 금액에 이미 더해져 있다) */}
                  {carriedDiff && (
                    <p data-testid="billing-carried-diff" style={TEXT_SM}>
                      {labels.carriedDiffLine(carriedDiff.from, carriedDiff.to, carriedDiff.changedOn, carriedDiff.days, carriedDiff.amount)}
                    </p>
                  )}
                  {scheduled && (
                    <p data-testid="billing-scheduled-interval" style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>
                      {labels.scheduledNote(scheduled.interval === 'annual')}
                    </p>
                  )}
                  {/* 출시 혜택 종료 요금 변경 — 동의해야 결제(아니면 이용 정지) / 동의함 (pivit-work PW-2647 · overview §2) */}
                  {launchBenefitNext && launchBenefitNext.consented === false && (
                    <p data-testid="billing-launch-benefit-next-pending" style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>
                      {labels.launchBenefitPendingNote(launchBenefitNext.chargeDate)}
                    </p>
                  )}
                  {/* 통지만 못 불러와 동의 여부를 모름 — 양쪽에 맞는 경고 한 줄 · [다시 시도] 없음 (PW-2647 · overview §5 11-09 정정) */}
                  {launchBenefitNext && launchBenefitNext.consented == null && (
                    <p data-testid="billing-launch-benefit-next-unknown" style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>
                      {labels.launchBenefitUnknownNote(launchBenefitNext.chargeDate)}
                    </p>
                  )}
                  {launchBenefitNext && launchBenefitNext.consented === true && (
                    <p data-testid="billing-launch-benefit-next-agreed" style={{ ...TEXT_XS, color: TONE_COLOR.ok }}>
                      {labels.launchBenefitAgreedNote(launchBenefitNext.newUnitPrice)}
                    </p>
                  )}
                  {/* 다음 청구일이 와 정기결제를 보류하는 동안만 (overview §2 «다음 청구일이 오면») */}
                  {withdrawal?.holdingRenewal && (
                    <p style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>{labels.withdrawHoldNote}</p>
                  )}
                  {sub.status === 'past_due' && (
                    <p data-testid="billing-past-due-anchor-note" style={{ ...TEXT_XS, fontWeight: 600, color: TONE_COLOR.bad }}>
                      {labels.pastDueNewAnchorNote}
                    </p>
                  )}
                  {/* 즉시 해지·환불이 끝날 때까지 정기결제 보류 (overview §2 · §7 · PW-2476) — 기획 시안처럼 띠가 있는 동안 늘 */}
                  {refundOpen && (
                    <p data-testid="billing-cancel-refund-hold" style={{ ...TEXT_XS, color: TONE_COLOR.warn }}>
                      {labels.cancelRefundHoldNote}
                    </p>
                  )}
                  {scheduled ? (
                    <p data-testid="billing-anchor-note" style={TEXT_XS}>
                      {scheduled.interval === 'annual'
                        ? labels.scheduledAutoPayAnnual(sub.nextBillingAt, nextMonth, nextDate)
                        : labels.scheduledAutoPayMonthly(sub.nextBillingAt, sub.anchorDay ?? nextDate)}
                    </p>
                  ) : sub.interval !== 'annual' && sub.anchorDay != null && (
                    <p data-testid="billing-anchor-note" style={TEXT_XS}>
                      {labels.anchorNote(sub.anchorDay)}
                    </p>
                  )}
                  {nextPeriodSeats?.state === 'open' && (
                    <ExpectedSeats labels={labels} data={nextPeriodSeats} seats={seatPreview.seats}
                      draft={expectedDraft} expected={expectedSeats} canEdit={canEdit}
                      onDraft={setExpectedDraft} onSave={onSaveExpectedSeats} />
                  )}
                  {nextPeriodSeats?.state === 'issued' && (
                    <p data-testid="billing-expected-seats-issued" style={TEXT_XS}>{labels.expectedSeatsIssued(nextPeriodSeats)}</p>
                  )}
                  </>)}
                </div>
              )}
              <div style={suspended ? COL : COL_RIGHT}>
                <span style={ROW_KEY}>{labels.methodLabel}</span>
                {sub.method ? (
                  <>
                    <p style={METHOD}>{labels.methodDisplay(sub.method.brand, sub.method.last4)}</p>
                    {/* 결제사가 유효기간을 안 알려 주는 카드(토스 자동결제 등록)는 exp 가 비어 온다 — 줄째 생략 */}
                    {sub.method.exp && (
                      <p style={TEXT_SM}>{labels.methodExp(sub.method.exp)}</p>
                    )}
                  </>
                ) : wireRegularMethod ? (
                  <>
                    <p data-testid="billing-wire-regular-method" style={METHOD}>{wireRegularMethod.label}</p>
                    {wireRegularMethod.desc && (
                      <p style={TEXT_XS}>{wireRegularMethod.desc}</p>
                    )}
                  </>
                ) : (
                  <>
                    <p style={{ ...METHOD, fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)', fontWeight: 600, color: TONE_COLOR.bad }}>
                      {labels.noMethod}
                    </p>
                    {sub.status === 'active' && !noNextBilling && (
                      <p data-testid="billing-no-method-next-fail" style={TEXT_XS}>{labels.noMethodNextFail}</p>
                    )}
                    <div style={{ marginTop: 'var(--spacing-md)' }}>
                      <EditBtn kind="secondary" size="sm" onClick={onNavigateMethods} disabled={!canEdit}>
                        {labels.registerMethod}
                      </EditBtn>
                    </div>
                  </>
                )}
              </div>
            </div>
          </Panel.Section>
        )}

        {/* ⑤ 이번 달 녹음 사용량 (PW-1023) — 앱이 값을 넘길 때만 */}
        {usage && <UsageSection usage={usage} />}

        {/* ⑥ 버튼 줄 — [청구 내역·영수증 보기] · [결제수단 관리] 왼쪽, [구독 해지] 오른쪽 */}
        <Panel.Section testId="billing-overview-actions">
          <div style={ROW}>
            <LinkButton onClick={onNavigateHistory}>{labels.viewHistory}</LinkButton>
            {onManageMethods && (
              <LinkButton data-testid="billing-manage-methods" onClick={onManageMethods}>{labels.manageMethods}</LinkButton>
            )}
            {showCancel && (
              <span style={PUSH_RIGHT}>
                <EditBtn kind="danger-ghost" size="sm" onClick={openCancel} disabled={!canEdit}>{labels.cancelSubscription}</EditBtn>
              </span>
            )}
          </div>
        </Panel.Section>
      </Panel>

      {/* 해지 방식 선택 창 — 공용 창 틀(ModalShell · PW-836). 해지 방식마다 칸 이름 + 설명 줄 + 버튼, 상자 없이. */}
      {cancelOpen && canEdit && (
        <ModalShell
          title={labels.cancelModalTitle}
          description={labels.cancelModalSub(plan.label, sub.seats, sub.interval, seatLinePurchased)}
          titleId="billing-cancel-title"
          closeLabel={labels.close}
          onClose={() => setCancelOpen(false)}
          zIndex={1000}
          className="adm-shell"
          testId="billing-cancel-modal"
          footer={
            <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={() => setCancelOpen(false)}>
              {labels.close}
            </Button>
          }
        >
          {pastDue ? (
            /* 미납 — 무환불 즉시 해지 하나만 (PW-1619) */
            <div data-testid="billing-cancel-past-due" style={OPTION}>
              <div className="tl-group-modal-label">
                {labels.pastDueCancelTitle}{' '}
                <span style={OPTION_TAG}>{labels.pastDueCancelBadge}</span>
              </div>
              <NoticeLines lines={sentences(labels.pastDueCancelDesc(plan.label))} />
              <Btn kind="danger" onClick={() => void handlePastDue()} disabled={anyCancelBusy && !cancelBusy} pending={cancelBusy} pendingLabel={labels.refundBusy}>{labels.pastDueCancelAction}</Btn>
            </div>
          ) : (
            <Stack gap="3xl">
              {/* ⓐ 기간말 해지 (항상 노출, 기본·무환불) — 이미 해지 예약 중이면(배너의 [즉시 해지·환불]로 연 창) 버튼 없이 한 줄
                  (pivit-work PW-3503 · overview §4 «[즉시 해지·환불] — 해지 예약 배너» · 시안 billing-app.jsx «sub.cancelAtPeriodEnd ?») */}
              {sub.cancelAtPeriodEnd ? (
                <div data-testid="billing-period-end-reserved" style={OPTION}>
                  <NoticeLines lines={[labels.periodEndAlreadyReserved(labels.contractLastDay(sub.nextBillingAt))]} />
                </div>
              ) : (
                <div style={OPTION}>
                  <div className="tl-group-modal-label">
                    {labels.periodEndTitle}{' '}
                    <span style={OPTION_TAG}>{labels.periodEndBadge}</span>
                  </div>
                  <NoticeLines lines={sentences(labels.periodEndDesc(sub.nextBillingAt, plan.label))} />
                  <Btn kind="secondary" onClick={() => void handlePeriodEnd()} disabled={anyCancelBusy && !cancelBusy} pending={cancelBusy} pendingLabel={labels.refundBusy}>{labels.periodEndAction}</Btn>
                </div>
              )}

              {/* ⓑ 즉시 해지+환불 (환불 사유 충족 시에만 노출) — 견적을 다시 받는 동안은 옛 금액 대신 불러오는 중(ⓒ 와 같은 줄) */}
              {refundQuoteLoading ? (
                <p data-testid="billing-refund-loading" style={TEXT_XS}>{labels.refundLoading}</p>
              ) : quote.eligible ? (
                <div style={OPTION}>
                  <div className="tl-group-modal-label">{labels.refundTitle}</div>
                  <NoticeLines lines={[quote.reason === 'cooling_off'
                    ? labels.refundCoolingDesc
                    : labels.refundAnnualDesc(quote.monthsUsed, quote.listMonthly)]} />
                  {quote.reason === 'cooling_off' && quote.coolingOffDaysLeft != null && (
                    <p data-testid="billing-cooling-off-deadline" style={{ ...TEXT_SM, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {labels.refundCoolingDeadline(quote.coolingOffDaysLeft, quote.coolingOffLastDate)}
                    </p>
                  )}
                  {/* 구독 결제 줄과 요금제 변경 차액 결제 줄 — 환불 1건, 결제마다 돌려준다 (overview §4 ⓒ 행 · PW-2475) */}
                  {Array.isArray(quote.lines) && quote.lines.length > 1 && (
                    <div data-testid="billing-refund-lines" style={{ ...COL, alignSelf: 'stretch' }}>
                      {quote.lines.map((line) => (
                        <div key={`${line.kind}-${line.invoiceId}`} style={{ ...TEXT_SM, display: 'flex', justifyContent: 'space-between' }}>
                          <span>{line.kind === 'plan_change' ? labels.refundLinePlanChange : line.kind === 'addon' ? labels.refundLineAddon : line.kind === 'seat' ? labels.refundLineSeat : labels.refundLineSubscription}</span>
                          <span>{won(line.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ ...TEXT_SM, alignSelf: 'stretch', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-primary)' }}>
                    <span>{labels.expectedRefund}</span>
                    <span style={{ fontSize: 'var(--font-size-text-lg)', fontWeight: 700, color: TONE_COLOR.ok }}>{won(quote.amount)}</span>
                  </div>
                  <NoticeLines tone="muted" lines={sentences(labels.refundNote)} />
                  <Btn kind="danger" onClick={() => void handleRefund()} disabled={anyCancelBusy && !refundBusy} pending={refundBusy} pendingLabel={labels.refundBusy}>
                    {labels.refundAction(quote.amount)}
                  </Btn>
                </div>
              ) : quote.reason === 'annual_no_refund' ? (
                /* 연간 «해지 불가» — 운영 인정이 없으면 ⓑ 대신 회색 안내 + [고객지원 문의] (pivit-work PW-3503 · overview §4 «해지 방식 선택 모달 — 연간») */
                <div data-testid="billing-annual-no-refund" style={OPTION}>
                  <BillingInlineNote icon={<InfoGlyph size={14} />}>
                    <strong style={{ color: 'var(--text-primary)' }}>{labels.annualNoRefundLead}</strong>{' '}
                    {/* 꼭 읽을 안내(계약 끝날 · 고객지원 요청법)라 흐린 회색이 아니라 보조 글자색(frontend-traps «흐린 회색 금지») */}
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {labels.annualNoRefundRest(labels.contractLastDay(sub.nextBillingAt))}
                    </span>
                  </BillingInlineNote>
                  {onContactSupport && (
                    <Btn kind="secondary" onClick={onContactSupport}>{labels.contactSupport}</Btn>
                  )}
                </div>
              ) : (
                <BillingInlineNote icon={<InfoGlyph size={14} />}>
                  {quote.reason === 'annual_zero'
                    ? labels.annualZeroNote(quote.monthsUsed)
                    : labels.monthlyNoRefundNote}
                </BillingInlineNote>
              )}

              {/* ⓒ 업그레이드 철회 (pivit-work PW-2475 · overview §4 ⓒ) — ⓐ 와 같은 선택지 모양 + secondary.
                  해지가 아니라 직전 요금제로 돌아가는 선택지다. 견적을 받는 동안은 불러오는 중 표시 */}
              {refundQuoteLoading ? (
                <p data-testid="billing-withdraw-loading" style={TEXT_XS}>{labels.withdrawLoading}</p>
              ) : withdrawQuote?.eligible ? (
                <div data-testid="billing-withdraw-option" style={OPTION}>
                  <div className="tl-group-modal-label">{labels.withdrawTitle}</div>
                  <NoticeLines lines={[
                    (withdrawQuote.paid
                      ? labels.withdrawDescPaid(withdrawQuote.fromPlanName, plan.label, withdrawQuote.amount)
                      : labels.withdrawDescCarried(withdrawQuote.carriedAmount, withdrawQuote.fromPlanName))
                    + labels.withdrawDescTail(withdrawQuote.nextBillingDate ?? sub.nextBillingAt),
                  ]} />
                  <Btn kind="secondary" onClick={() => void handleWithdraw()} disabled={anyCancelBusy && !withdrawBusy} pending={withdrawBusy} pendingLabel={labels.withdrawBusy}>
                    {withdrawQuote.paid ? labels.withdrawActionPaid(withdrawQuote.amount) : labels.withdrawAction}
                  </Btn>
                </div>
              ) : null}
              {withdrawBlockedMessage && (
                <p data-testid="billing-withdraw-blocked" style={{ ...TEXT_XS, color: TONE_COLOR.bad }}>
                  {withdrawBlockedMessage}
                </p>
              )}
            </Stack>
          )}
        </ModalShell>
      )}

      {/* 청약철회 확정 창 (pivit-work PW-2532 · cancellation-refund-policy §4.2 ⑤) — 해지 창과 같은 공용 틀 */}
      {coolingOff && coolingOffOpen && canEdit && (
        <ModalShell
          title={labels.coolingOffModalTitle}
          description={labels.cancelModalSub(plan.label, sub.seats, sub.interval, seatLinePurchased)}
          titleId="billing-cooling-off-title"
          closeLabel={labels.close}
          onClose={() => setCoolingOffOpen(false)}
          zIndex={1000}
          className="adm-shell"
          testId="billing-cooling-off-modal"
          footer={<>
            <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" disabled={coolingOffBusy}
              onClick={() => setCoolingOffOpen(false)}>
              {labels.close}
            </Button>
            <Button className="tl-group-modal-btn adm-btn-danger" pending={coolingOffBusy} data-testid="billing-cooling-off-submit"
              onClick={() => void handleConfirmCoolingOff()}>
              {labels.coolingOffSubmit(coolingOff.amount)}
            </Button>
          </>}
        >
          <Stack gap="lg">
            <div>
              {[
                [labels.coolingOffReceivedLabel, coolingOff.receivedAt],
                [labels.coolingOffRequesterLabel, coolingOff.requesterName],
                [labels.coolingOffAmountLabel, labels.coolingOffAmountValue(coolingOff.amount, coolingOff.paidTotal)],
                [labels.coolingOffConfirmByLabel, labels.coolingOffConfirmByValue(coolingOff.confirmBy)],
              ].map(([k, v]) => (
                <div key={k} style={KV_ROW}>
                  <span style={KV_KEY}>{k}</span>
                  <span style={KV_VALUE}>{v}</span>
                </div>
              ))}
            </div>
            <NoticeLines tone="muted" lines={sentences(labels.coolingOffNote)} />
          </Stack>
        </ModalShell>
      )}

      {/* 요금 변경 동의 창 (PW-2360 · «(PW-1426)» 동의 창 행) — 해지 창과 같은 공용 틀. 법이 고지하라는 넷
          (적용 시점 · 전후 단가 · 결제 방법 · 해지 조건)과 예상 금액, 무응답이면 인상 청구일부터 이용 정지라는 문장(PW-2549) */}
      {priceChange && priceChangeOpen && canEdit && (
        <ModalShell
          title={labels.priceChangeModalTitle}
          description={labels.priceChangeModalSub?.(sub.seats, sub.interval, seatLinePurchased)}
          titleId="billing-price-change-title"
          closeLabel={labels.close}
          onClose={onClosePriceChange}
          zIndex={1000}
          className="adm-shell is-wide"
          testId="billing-price-change-modal"
          footer={<>
            <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={onClosePriceChange}>
              {labels.close}
            </Button>
            {showCancel && canEdit && (
              <Button className="tl-group-modal-btn tl-group-modal-btn-secondary"
                data-testid="billing-price-change-cancel"
                onClick={() => { onClosePriceChange?.(); openCancel(); }}>
                {labels.priceChangeCancelSubscription}
              </Button>
            )}
            {(() => {
              const agree = (
                <Button className="tl-group-modal-btn tl-group-modal-btn-primary"
                  data-testid="billing-price-change-agree" pending={priceChangeSaving}
                  disabled={Boolean(newPaymentBlockedHint)}
                  onClick={() => onConsentPriceChange?.(priceChangeBodyRef.current?.innerText ?? '')}>
                  {labels.priceChangeAgree}
                </Button>
              );
              return newPaymentBlockedHint ? <Tooltip content={newPaymentBlockedHint}>{agree}</Tooltip> : agree;
            })()}
          </>}
        >
          <div ref={priceChangeBodyRef}>
            <Stack gap="lg">
              {priceChange.benefitEndDate && (
                <p style={{ ...TEXT_SM, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {labels.priceChangeReason(priceChange.benefitEndDate)}
                </p>
              )}
              <div>
                {[
                  [labels.priceChangeWhenLabel, labels.priceChangeWhenValue(priceChange.chargeDate)],
                  [labels.priceChangePriceLabel, labels.priceChangePriceValue(priceChange.oldUnitPrice, priceChange.newUnitPrice)],
                  [labels.priceChangeEstimateLabel, labels.priceChangeEstimateValue(priceChange.estimatedAmount, sub.seats),
                    labels.priceChangeEstimateNote],
                  [labels.priceChangeMethodLabel, labels.priceChangeMethodValue(sub.method?.last4)],
                  [labels.priceChangeCancelLabel, labels.priceChangeCancelValue(priceChange.chargeDate)],
                ].map(([label, value, note]) => (
                  <div key={label} style={KV_ROW}>
                    <span style={KV_KEY}>{label}</span>
                    <span style={KV_VALUE}>
                      {value}
                      {/* 예상 금액의 단서는 그 줄 바로 아래에 (PW-2360) */}
                      {note && <span style={{ ...TEXT_XS, display: 'block', fontWeight: 400 }}>{note}</span>}
                    </span>
                  </div>
                ))}
              </div>
              <NoticeLines lines={[typeof labels.priceChangeNoResponse === 'function'
                ? labels.priceChangeNoResponse(priceChange.chargeDate)
                : labels.priceChangeNoResponse]} />
            </Stack>
          </div>
        </ModalShell>
      )}

      {/* 해지 신청 확인 창 · 신청 취소 확인 창 (pivit-work PW-2550 · overview «해지 신청 확인 창» 행 · §4) — 해지 방식 선택 창과 같은 공용 틀.
          [해지 신청]·[신청 취소]는 도는 동안 진행 표시(두 번 누름 막음) */}
      {suspended && cancelReqModal && canEdit && (
        <ModalShell
          title={cancelReqModal === 'request' ? labels.cancelRequestModalTitle : labels.cancelRequestWithdrawTitle}
          titleId="billing-cancel-request-title"
          closeLabel={labels.close}
          onClose={() => setCancelReqModal(null)}
          busy={cancelReqBusy}
          zIndex={1000}
          className="adm-shell"
          testId={cancelReqModal === 'request' ? 'billing-cancel-request-modal' : 'billing-cancel-request-withdraw-modal'}
          footer={<>
            <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" disabled={cancelReqBusy}
              onClick={() => setCancelReqModal(null)}>
              {labels.close}
            </Button>
            {cancelReqModal === 'request' ? (
              <Button className="tl-group-modal-btn adm-btn-danger" pending={cancelReqBusy} data-testid="billing-cancel-request-submit"
                onClick={() => runCancelRequest(() => onRequestCancellation?.(cancelReqReason))}>
                {labels.cancelRequestSubmit}
              </Button>
            ) : (
              <Button className="tl-group-modal-btn adm-btn-danger" pending={cancelReqBusy} data-testid="billing-cancel-request-withdraw-submit"
                onClick={() => runCancelRequest(() => onWithdrawCancellationRequest?.())}>
                {labels.cancelRequestWithdrawSubmit}
              </Button>
            )}
          </>}
        >
          {cancelReqModal === 'request' ? (
            <Stack gap="lg">
              <NoticeLines lines={[labels.cancelRequestModalBody]} />
              <NoticeLines tone="muted" lines={[labels.cancelRequestModalNote]} />
              <FormField label={labels.cancelRequestReasonLabel}
                className="tl-group-modal-field" labelClassName="tl-group-modal-label">
                <TextArea rows={3} value={cancelReqReason} maxLength={cancellationReasonMaxLength}
                  onChange={(e) => setCancelReqReason(e.target.value)} />
              </FormField>
            </Stack>
          ) : (
            <NoticeLines lines={[labels.cancelRequestWithdrawBody]} />
          )}
        </ModalShell>
      )}
    </BillingPage>
  );
}
