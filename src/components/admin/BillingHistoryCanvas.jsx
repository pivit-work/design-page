import { useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { FileTextGlyph } from '../shared/lineIcons.jsx';
import { FrameTable, NoticeLines, Panel, StatStrip } from '../frames/index.js';
import { BillingPage, BillingPageHead } from './kit/BillingSurface.jsx';
import { billingReadableHeads } from './kit/billingReadableHeads.jsx';
import { BILLING_PAGE_WIDTH } from './kit/billingPageWidth.js';
import { won, seatNum } from '../shared/money.js';
import { BadgeCap, HeadInfo } from '../shared/RowBadgeCap.jsx';
import { spanText } from '../shared/displayDay.js';

// ─────────────────────────────────────────────────────────────
// 결제·구독 — 청구 내역·영수증(카드매출전표) (BillingHistoryCanvas)  /admin/billing/history
// pivit-specs 의 billing-history.jsx 시안을 design-page 정본으로 포팅.
//
// 세금계산서 미발행(spec §5.1) — 증빙은 영수증(카드매출전표)뿐.
// 데이터·라벨은 모두 props 로 받는다 (page wrapper 가 fetch·매핑·i18n·다운로드를
// 소유). 캔버스는 인라인 스타일로 자기 완결적으로 렌더한다.
// ─────────────────────────────────────────────────────────────


const DEFAULT_LABELS = {
  viewOnly: '조회 전용',
  pageTitle: '청구 내역',
  pageSubtitle:
    '회사의 청구서와 영수증(카드매출전표)을 확인하고 다운로드합니다. 세금계산서는 발행하지 않습니다.',

  summaryTotalPaid: '총 결제 금액',
  summaryPaidCount: '결제 완료',
  summaryTotalCount: '전체 청구',
  countUnit: (n) => `${n}건`,

  statusLabels: {
    paid: '결제완료',
    open: '미결제',
    void: '취소됨',
    uncollectible: '수금불가',
    // 회사 통장 송금 청구서 (pivit-work PW-3272 · history policy «상태 «입금 대기»·«만료»» 행)
    awaiting: '입금 대기',
    expired: '만료',
  },
  depositPartialLine: (received, remaining) => `${won(received)} 받음 · ${won(remaining)} 남음`,
  openDeposit: '입금 안내',
  taxInvoiceLink: '세금계산서',
  modifyTaxInvoiceLink: '수정 세금계산서',
  taxInvoiceIssuing: '세금계산서 발급 중',
  taxInvoiceContact: '세금계산서는 문의해 주세요',
  taxInvoiceSupport: '고객지원',
  approvalLine: (no) => `세금계산서 · 승인번호 ${no}`,
  modifyApprovalLine: (no) => `수정 세금계산서 · 승인번호 ${no}`,
  copyApproval: '복사',
  refundBankNote: (bank) => `운영팀이 ${bank} 계좌로 송금해 드립니다. 요청하신 날부터 3영업일 안에 끝납니다.`,
  refundBankNoteEdited: (bank) => `운영팀이 ${bank} 계좌로 송금해 드립니다. 고치신 날부터 3영업일 안에 끝납니다.`,
  refundEditAccount: '계좌 고치기',
  refundBankDone: (date) => `운영팀이 ${date} 송금해 드렸습니다.`,

  // 청구 사유 배지 — 무엇에 대한 청구인가(screen-billing-history.policy §2 · PW-324)
  billingReasons: {
    initial: '첫 결제',
    rebill: '정기결제',
    seat_increment: '좌석 추가(일할)',
    // 갱신 청구서보다 늘어난 좌석의 12개월분 (pivit-work PW-4175)
    new_period_seats: '새 기간 좌석 추가',
    plan_change: '요금제 변경(차액)',
    // «전자결재 · 휴가 패키지»를 산 날의 일할 결제 (pivit-work PW-2782 · history «청구 사유 «애드온 구매»» 행)
    addon_purchase: '애드온 구매(일할)',
  },
  seatIncrementTooltip: '첫 청구 주기 안에 추가된 좌석의 남은 기간분입니다',
  // 요금제 변경 차액 줄 hover (pivit-work PW-2475 · screen-billing-history §4)
  planDiffTooltip: '요금제를 올린 날부터 다음 청구일 전날까지의 차액입니다. 청구 기준일은 바뀌지 않습니다',

  refundLabels: {
    completed_full: '환불완료',
    completed_partial: '부분환불',
    processing: '환불 처리 중',
    failed: '환불 실패',
  },
  refundReasons: {
    cooling_off: '청약철회',
    annual_midterm: '연간 중도해지',
    credit_pack: '크레딧팩',
    goodwill: '예외 환불',
    error: '오결제 정정',
  },
  refundAmount: (amount) => `환불 −${won(amount)}`,
  // 돈이 아직 안 돌아간 환불은 금액 줄을 «취소됨»처럼 흐리게 — 끝난 환불로 읽히지 않게(PW-1956)
  refundPendingAmount: (amount) => `환불 예정 −${won(amount)}`,
  refundNotDoneAmount: (amount) => `환불 안 됨 −${won(amount)}`,
  partialRefundNote: '부분취소 전표(차액) 발급',
  // 결제사 환불이 자동 재시도까지 다 실패해 운영팀이 처리한다(PW-1816 답 (나) · PW-1944)
  refundFailedNote: '운영팀이 연락드립니다',
  // 운영팀이 결제사 밖에서 돌려주고 «환불 완료»를 기록한 환불(pivit-work PW-2476 · cancellation-refund-policy §7-B · history policy §7)
  refundOffPgNote: (paidAt) => `운영팀이 ${paidAt} 결제사 밖에서 돌려드렸습니다. 카드 취소 전표는 없습니다`,
  voidNote: '취소됨',
  // 상태 칸 머리 ⓘ — 같은 문장이 줄마다 되풀이되던 환불 안내를 한 번만 (admin-spec §7.1-A «결제 › 청구 내역» · PW-3451). 두 문장 · 120자 안
  statusHeadInfo:
    '환불 승인은 PALBIT 운영팀이 승인한 환불로, [환불 받기]를 누르면 원 결제수단으로 돌려드립니다. 환불 실패는 자동 재시도가 끝난 환불이며 운영팀이 연락드립니다.',
  headInfoLabel: (name) => `${name} 설명`,
  // 상태 칸 배지가 둘을 넘을 때 «외 N» (말풍선에 나머지 배지와 사유)
  moreBadges: (n) => `외 ${n}`,

  // 운영자가 승인한 예외 환불·오결제 정정 — 받기 전 «환불 승인» 줄 (pivit-work PW-2525 · history policy §2·§4·§5 · cancellation-refund-policy §7-A)
  refundApprovalLabel: '환불 승인',
  refundApprovalNote: 'PALBIT 운영팀이 승인한 환불입니다. 받으면 원 결제수단으로 돌려드립니다.',
  refundApprovalInquiry: (no) => `· 문의 #${no}`,
  refundApprovalAmount: (amount) => `돌려받을 금액 −${won(amount)}`,
  receiveRefundButton: '환불 받기',
  receiveRefundBlocked: '이 결제의 다른 환불이 끝난 뒤 받을 수 있습니다',
  receiveModal: {
    title: '환불을 받을까요?',
    invoiceNo: '청구번호',
    paidAt: '결제일',
    total: '결제 금액',
    reason: '환불 사유',
    amount: '돌려받을 금액',
    vatNote: (vat) => `VAT 포함 · 부가세 ${won(vat)}`,
    pgNote: '원 결제수단(카드)으로 취소됩니다. 카드사 일정에 따라 반영까지 며칠이 걸릴 수 있습니다.',
    subscriptionNote: '구독 · 요금제 · 다음 청구일은 바뀌지 않습니다.',
    // 창 오른쪽 위 닫기 X 의 화면 읽기 이름 — 기획서에 없어 개발이 정했다
    close: '닫기',
    cancel: '취소',
    confirm: '환불 받기',
    busy: '요청 중…',
    failed: '환불을 요청하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    retry: '다시 시도',
  },

  filterTabs: {
    all: '전체',
    paid: '결제완료',
    open: '미결제',
    failed: '실패·취소',
  },

  tableHeaders: {
    invoiceNo: '청구번호',
    period: '청구 기간',
    seats: '좌석 수',
    amount: '금액',
    status: '상태',
    receipt: '영수증',
  },
  seatsUnit: (n) => `${seatNum(n)}명`,
  receiptButton: '영수증',
  receiptDownloading: '다운로드 중…',
  pgReceiptLink: '카드사 전표',

  emptyTitle: '아직 청구 내역이 없습니다',
  emptyDesc: '유료 플랜(Starter 이상)으로 전환하면 첫 청구서가 발행됩니다.',
  emptyCta: '플랜 보기',
  noFilterResult: '선택한 조건에 해당하는 청구 내역이 없습니다.',
  // 청구서 목록을 못 받았을 때 표 자리 카드 (history policy §3 «청구 내역을 불러오지 못함» · §5 · pivit-work PW-3131)
  loadFailedTitle: '청구 내역을 불러오지 못했습니다',
  loadFailedDesc: '잠시 후 다시 시도해 주세요.',
  loadFailedRetry: '다시 시도',
};

function mergeLabels(provided) {
  if (!provided) return DEFAULT_LABELS;
  return {
    ...DEFAULT_LABELS,
    ...provided,
    statusLabels: { ...DEFAULT_LABELS.statusLabels, ...(provided.statusLabels || {}) },
    billingReasons: { ...DEFAULT_LABELS.billingReasons, ...(provided.billingReasons || {}) },
    refundLabels: { ...DEFAULT_LABELS.refundLabels, ...(provided.refundLabels || {}) },
    refundReasons: { ...DEFAULT_LABELS.refundReasons, ...(provided.refundReasons || {}) },
    filterTabs: { ...DEFAULT_LABELS.filterTabs, ...(provided.filterTabs || {}) },
    tableHeaders: { ...DEFAULT_LABELS.tableHeaders, ...(provided.tableHeaders || {}) },
    receiveModal: { ...DEFAULT_LABELS.receiveModal, ...(provided.receiveModal || {}) },
  };
}

// 딱지 뜻 — 색은 공용 상태 딱지 표(statusBadgeTones.js)가 정한다. 모양은 1on1 완료 화면 딱지(`.ono-done-badge` · 6/2 · 모서리 8 · 12px)
// (pivit-work PW-3132 — 화면이 칠하던 초록·주황·빨강 hex 를 뜻으로 바꿨다).
const STATUS_TONE = {
  paid: 'success',
  open: 'warning',
  void: 'neutral',
  uncollectible: 'danger',
};

// 청구 사유 딱지 — 사유가 없는 옛 청구서는 「정기결제」로 표기한다(policy §7, 필터에서 빼지 않는다).
// «첫 결제»는 «정기결제»와 같은 회색 — 뜻 없는 분류에 색을 쓰지 않는다(시안 ㊲). 주기 중간 일할 청구(좌석 추가 ·
// 요금제 변경 차액 · 애드온 구매 · PW-2475 · PW-2782)는 전처럼 셋이 같은 주의 색.
const REASON_TONE = {
  initial: 'neutral',
  rebill: 'neutral',
  seat_increment: 'warning',
  new_period_seats: 'warning',
  plan_change: 'warning',
  addon_purchase: 'warning',
};
const reasonKey = (inv) => (REASON_TONE[inv.billing_reason] ? inv.billing_reason : 'rebill');

// 환불(Refund) 딱지 뜻 — cancellation-refund-policy.md §9
const REFUND_TONE = {
  completed_full: 'neutral',
  completed_partial: 'accent',
  processing: 'warning',
  failed: 'danger',
};
const refundMetaKey = (r) =>
  r.status === 'completed' ? `completed_${r.type}` : r.status;

// 한 청구서의 환불 줄들 — 오결제 정정 뒤 해지 환불처럼 여럿이면 `refunds` 로 받아 줄마다 그린다(pivit-work PW-2525).
// 하나만 주는 옛 모양(`refund`)도 그대로 받는다.
const refundsOf = (inv) => (Array.isArray(inv.refunds) ? inv.refunds : inv.refund ? [inv.refund] : []);


/** 칸 안 작은 글(12/18) — 금액 밑 환불 줄 · 상태 밑 안내. 긴 안내는 낱말 단위로 꺾는다(표 칸은 한 줄이 기본이라 풀어 준다). */
const SMALL_STYLE = {
  fontSize: 'var(--font-size-text-xs)',
  lineHeight: 'var(--line-height-text-xs)',
  fontWeight: 500,
  color: 'var(--text-secondary)',
};
const NOTE_STYLE = { ...SMALL_STYLE, whiteSpace: 'normal', overflowWrap: 'break-word', wordBreak: 'keep-all', maxWidth: 220 };
/**
 * 금액 칸의 작은 금액 줄(«환불 예정 −₩15,942,960» · «환불 승인 …») — 칸은 한 줄 · 넘침 숨김이라(FrameTable) 금액이 크면 앞자리가 잘렸다.
 * 낱말 사이에서만 꺾어(keep-all) 숫자는 한 덩어리로 남긴다(pivit-work PW-3272 · «고정 칸에서 숫자를 말줄임으로 자르지 않는다»).
 */
const AMOUNT_SMALL_STYLE = { ...SMALL_STYLE, whiteSpace: 'normal', wordBreak: 'keep-all', textAlign: 'right' };
/** 상태 칸 환불 딱지 — «부분 환불 완료 · 연간 중도해지 · 법령에 따른 해지»처럼 길면 칸 안에서 꺾는다(종전 한 줄이라 오른쪽이 끊김 · PW-3272). */
const REFUND_BADGE_WRAP_STYLE = { flex: '0 1 auto', maxWidth: '100%', whiteSpace: 'normal', wordBreak: 'keep-all' };
/**
 * 글 사이 글자 단추 — [계좌 고치기] · 승인번호 [복사] (PW-3272). 같은 줄 글과 같은 크기 · 강조색 · 밑줄. 색은 같은 결제 화면들의
 * 글 사이 글자 단추(결제하기 [이용약관 전문 보기] `T.accentText`)와 이 캔버스 강조 글의 `--text-brand-secondary` — 흰 바탕에서 읽힌다.
 */
const TEXT_BUTTON_STYLE = {
  background: 'none',
  border: 'none',
  padding: 0,
  font: 'inherit',
  fontWeight: 700,
  color: 'var(--text-brand-secondary)',
  textDecoration: 'underline',
  cursor: 'pointer',
};
const CELL_STACK_STYLE = { display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xs)', alignItems: 'flex-start', minWidth: 0 };
const CELL_STACK_RIGHT_STYLE = { ...CELL_STACK_STYLE, alignItems: 'flex-end', gap: 'var(--spacing-xxs)' };

/**
 * 결제 뒤 전체환불로 «취소됨»이 된 청구서 — 결제된 적이 있다(결제 시각). 결제 없이 취소된 청구서(입금 대기 취소 · 기한 지남 ·
 * 카드로 결제해 닫힌 송금)는 결제 시각이 없다. 금액 옆 «취소됨»과 「카드사 전표」가 같은 판정을 쓴다(screen-billing-history.policy
 * 엣지 «취소됨 · 수금불가 건 표시» · pivit-work PW-2206 · PW-3528). 서버 전표 주소 판정(pg-receipt-url)과 같은 잣대.
 */
function isRefundedVoid(inv) {
  return inv.status === 'void' && !!inv.paid_at;
}
/** 금액 줄 — 금액 굵은 글 + «취소됨». 한 줄이 칸보다 넓을 때만 «취소됨»이 아래로 간다(간격은 종전 marginLeft sm 그대로). */
const AMOUNT_LINE_STYLE = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'flex-end',
  alignItems: 'baseline',
  columnGap: 'var(--spacing-sm)',
  fontWeight: 600,
  color: 'var(--text-primary)',
};

/** 금액 칸의 환불 금액 한 줄 — 끝난 환불만 강조색, 처리 중·실패는 «취소됨»과 같은 흐린 글씨(PW-1956). */
function RefundAmountLine({ refund, labels }) {
  if (refund.status === 'completed') {
    return (
      <div style={{ ...AMOUNT_SMALL_STYLE, fontWeight: 600, color: 'var(--text-brand-secondary)' }}>
        {labels.refundAmount(refund.amount)}
      </div>
    );
  }
  return (
    <div style={AMOUNT_SMALL_STYLE}>
      {refund.status === 'failed'
        ? labels.refundNotDoneAmount(refund.amount)
        : labels.refundPendingAmount(refund.amount)}
    </div>
  );
}

/** 환불 사유 문구 — 표에 없는 값(DB 에 손으로 넣은 줄 · `constructor` 같은 이름)은 '' (pivit-work PW-3131). */
function refundReasonText(labels, reason) {
  const map = labels.refundReasons || {};
  const text = Object.prototype.hasOwnProperty.call(map, reason) ? map[reason] : '';
  return typeof text === 'string' ? text : '';
}

/**
 * 상태 칸의 환불 한 건 — 배지는 상태 낱말 하나(사유를 붙이지 않는다). 사유와 그 줄의 안내 문장(부분취소 전표 · 운영팀 연락 · 송금 · 결제사 밖 환불)은
 * 행에 두지 않고 배지 말풍선으로 옮긴다(admin-spec §7.1-A «결제 › 청구 내역» · PW-3451). 말풍선은 «{사유} · {안내}».
 * 돌려주는 항목: `{ key, text(«외 N» 말풍선용), urgent, node }`.
 */
function refundBadgeItem(refund, labels, index) {
  const tone = REFUND_TONE[refundMetaKey(refund)] || REFUND_TONE.processing;
  // 회사 통장 송금 결제의 환불 — 운영팀이 송금한다(pivit-work PW-3272 · history policy [계좌 고치기] 행 · 정본 §4-5)
  const bank = refund.bankRefund;
  const word = labels.refundLabels[refundMetaKey(refund)] || '';
  const reason = refundReasonText(labels, refund.reason);
  const notes = [];
  // 부분취소 전표는 환불이 끝난 뒤에 나온다(policy §7 「완료 후 노출」)
  if (refund.type === 'partial' && refund.status === 'completed' && !refund.offPg) notes.push(labels.partialRefundNote);
  // 환불 실패는 사용자가 할 일이 없다 — 운영팀이 연락한다
  if (refund.status === 'failed') notes.push(labels.refundFailedNote);
  // 운영팀이 송금할 환불이 «처리 중»인 동안 — 은행 계좌 안내. 아직 계좌를 받지 않았으면(bankLabel 없음) 안내 문장이 없다
  // 앱이 그 줄만의 안내(`note`)를 주면 그것을 쓴다 — 회사 삭제로 접수된 환불(pivit-work PW-3934)
  if (bank && refund.status !== 'completed' && refund.status !== 'failed' && (bank.note || bank.bankLabel)) {
    if (bank.note) notes.push(bank.note);
    else notes.push(bank.edited ? labels.refundBankNoteEdited(bank.bankLabel) : labels.refundBankNote(bank.bankLabel));
  }
  if (bank && refund.status === 'completed') notes.push(labels.refundBankDone(bank.paidAtLabel));
  // 결제사 밖에서 끝낸 환불 — 취소 전표가 없다(PW-2476)
  if (!bank && refund.offPg && refund.status === 'completed') notes.push(labels.refundOffPgNote(refund.offPg.paidAt));
  const tip = [reason, ...notes].filter(Boolean).join(' · ');
  return {
    key: `refund-${index}`,
    text: [word, reason].filter(Boolean).join(': '),
    // 환불 실패는 운영팀 연락을 기다려야 하는 줄이라 먼저 보인다
    urgent: refund.status === 'failed',
    node: (
      <Tooltip content={tip || null}>
        <StatusBadge className="ono-done-badge bill-hist-badge" tone={tone} style={REFUND_BADGE_WRAP_STYLE} tabIndex={tip ? 0 : undefined}
          data-testid={`billing-history-refund-badge-${refund.status}`}>
          {word}
        </StatusBadge>
      </Tooltip>
    ),
  };
}

/** 송금 환불의 [계좌 고치기] — 어드민이 할 일이라 행에 그대로 둔다(문장은 배지 말풍선으로). */
function RefundAccountButton({ refund, labels, onEditRefundAccount }) {
  const bank = refund.bankRefund;
  if (!bank || refund.status === 'completed' || refund.status === 'failed' || !onEditRefundAccount) return null;
  return (
    <span data-testid="billing-history-refund-bank" style={NOTE_STYLE}>
      <button type="button" onClick={() => onEditRefundAccount(refund)} style={TEXT_BUTTON_STYLE}
        data-testid="billing-history-refund-edit-account">
        {bank.actionLabel || labels.refundEditAccount}
      </button>
    </span>
  );
}

const FILTER_TABS = [
  { key: 'all', statuses: null, labelKey: 'all' },
  { key: 'paid', statuses: ['paid'], labelKey: 'paid' },
  { key: 'open', statuses: ['open'], labelKey: 'open' },
  { key: 'failed', statuses: ['void', 'uncollectible'], labelKey: 'failed' },
];

// onClick 이 돌려주는 약속(Promise)은 Button 에 넘기지 않는다 — 넘기면 Button 이 글자를 감추고 도는 표시만 띄워,
// 화면이 직접 바꾸는 «다운로드 중…»·«카드 인증 창을 여는 중...» 같은 진행 글자가 안 보인다(기획서가 글자로 정함).
const fireOnly = (onClick) => (onClick ? (e) => { onClick(e); } : undefined);
// 버튼은 공용 Button(디자이너 어드민 버튼과 같은 값)으로 그린다 (pivit-work PW-2938). 손으로 칠한 값을 두지 않는다.
// 결제사가 준 바깥 문서(href)는 같은 모양의 링크로 새 탭에서 연다 (pivit-work PW-2182) — 부품 클래스만 붙인다.
function Btn({ children, onClick, kind = 'primary', disabled, size = 'md', href }) {
  const variant = kind === 'danger' ? 'danger-ghost' : kind;
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer"
        className={`dp-btn dp-btn--${variant} dp-btn--${size}`} style={{ textDecoration: 'none' }}>
        <span className="dp-btn__label">{children}</span>
      </a>
    );
  }
  return (
    <Button variant={variant} size={size} onClick={fireOnly(onClick)} disabled={disabled}>
      {children}
    </Button>
  );
}

/** 필터 줄 — 디자이너 세그먼트 왼쪽 · 오른쪽 «N건»(13/20 흐림). 시안 ㉟. */
const FILTER_ROW_STYLE = { display: 'flex', alignItems: 'center', gap: 'var(--spacing-lg)', minWidth: 0 };
const FILTER_COUNT_STYLE = {
  marginLeft: 'auto',
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 'var(--line-height-text-sm)',
  color: 'var(--text-tertiary)',
  whiteSpace: 'nowrap',
};
/** 판 가운데 안내(불러오기 실패 · 빈 내역 · 필터 결과 없음) — 모양은 전과 같다(시안 ㊵ «그대로»). */
const CENTER_STYLE = { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 'var(--spacing-md)' };
const CENTER_TITLE_STYLE = { fontSize: 'var(--font-size-text-md)', lineHeight: 'var(--line-height-text-md)', fontWeight: 700, color: 'var(--text-primary)' };
const CENTER_DESC_STYLE = { fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--spacing-lg)' };
// 청구번호는 «INV-2026-00001»(14자)라 칸에 들어가지만, 그보다 긴 번호(옛 시드 «INV-SEED-…»)는 옆 칸으로 넘치지 않고 칸 안에서 꺾는다.
const NO_NUM_STYLE = {
  fontWeight: 600,
  color: 'var(--text-primary)',
  fontVariantNumeric: 'tabular-nums',
  maxWidth: '100%',
  // 표 칸은 한 줄(nowrap)이 기본이라 꺾기를 따로 푼다.
  whiteSpace: 'normal',
  overflowWrap: 'anywhere',
};

/** [환불 받기] 창의 금액 줄 — 이름 왼쪽(14 보조) / 값 오른쪽(굵게). 돌려받을 금액 줄만 위에 선 · 16 굵게. 시안 ㊴. */
const KV_LIST_STYLE = { display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' };
const KV_ROW_STYLE = {
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: 'var(--spacing-lg)',
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 'var(--line-height-text-sm)',
  color: 'var(--text-secondary)',
};
const KV_VALUE_STYLE = { fontWeight: 600, color: 'var(--text-primary)', textAlign: 'right' };
const KV_TOTAL_STYLE = {
  ...KV_ROW_STYLE,
  paddingTop: 'var(--spacing-lg)',
  borderTop: '1px solid var(--border-secondary)',
  fontSize: 'var(--font-size-text-md)',
  lineHeight: 'var(--line-height-text-md)',
  fontWeight: 700,
  color: 'var(--text-primary)',
};

export default function BillingHistoryCanvas({
  invoices = [],
  role = 'owner',
  labels: providedLabels,
  onDownloadReceipt,
  onViewPlans,
  onReceiveRefund,
  // 청구서 목록을 못 받음 — 갖고 있던 목록이 없을 때만 빈 안내 대신 실패 카드 + [다시 시도]
  loadFailed = false,
  onRetry,
  /**
   * 회사 통장 송금 (pivit-work PW-3272). 청구서 줄에 `collection_method: 'bank_transfer'` ·
   * `deposit: { state: 'awaiting'|'expired'|'past_due', received_amount, remaining_amount }` · 카드로 낸 송금 청구서는 `paid_by_card: true`(증빙 칸에 카드 전표 · PW-3870) ·
   * `tax_invoices: [{ id, kind: 'normal'|'modify', status: 'issued'|'issuing'|'contact', document_url, approval_no }]` 가 실려 온다.
   * 환불 줄에는 `bankRefund: { bankLabel, edited, paidAtLabel }` — `bankLabel` 이 null 이면 아직 계좌를 받지 않은 환불(처리 중이면 [계좌 고치기]만).
   */
  onOpenDeposit,
  onOpenTaxInvoice,
  onCopyApproval,
  onEditRefundAccount,
  onSupport,
}) {
  const labels = mergeLabels(providedLabels);
  const [filterKey, setFilterKey] = useState('all');
  const [downloading, setDownloading] = useState({}); // { [invoiceId_receipt]: true }
  // [환불 받기]는 결제 권한자만 — 조회 전용(hr_admin)이거나 화면이 받는 길을 안 주면 줄만 보인다(history policy §6)
  const canReceiveRefund = role !== 'hr_admin' && typeof onReceiveRefund === 'function';
  // 확인 창 — 연 청구서와 그때의 승인을 함께 둔다(받은 뒤 다시 읽어 승인이 사라져도 창이 비지 않게)
  const [receiveTarget, setReceiveTarget] = useState(null); // { inv, approval }
  const [receiveBusy, setReceiveBusy] = useState(false);
  const [receiveFailed, setReceiveFailed] = useState(false);
  // 같은 틀 안 연타는 다시 그리기 전이라 disabled 가 아직 안 걸려 있다 — ref 로 곧장 막는다
  const receiveLock = useRef(false);

  const openReceive = (inv) => {
    setReceiveFailed(false);
    setReceiveTarget({ inv, approval: inv.refund_approval });
  };
  const closeReceive = () => {
    if (receiveLock.current) return;
    setReceiveTarget(null);
    setReceiveFailed(false);
  };
  // 화면이 돌려준 값이 'failed' 면 창을 연 채 실패를 알리고 [다시 시도], 그 밖은 닫는다 — 토스트·다시 읽기는 화면 몫
  const confirmReceive = async () => {
    if (receiveLock.current || !receiveTarget) return;
    receiveLock.current = true;
    setReceiveBusy(true);
    setReceiveFailed(false);
    let result;
    try {
      result = await onReceiveRefund?.(receiveTarget.inv, receiveTarget.approval);
    } catch {
      result = 'failed';
    }
    receiveLock.current = false;
    setReceiveBusy(false);
    if (result === 'failed') setReceiveFailed(true);
    else setReceiveTarget(null);
  };

  // 필터 적용
  const activeTab = FILTER_TABS.find((t) => t.key === filterKey) || FILTER_TABS[0];
  const filteredInvoices = invoices.filter((inv) =>
    !activeTab.statuses ? true : activeTab.statuses.includes(inv.status),
  );

  // 요약 집계 (전체 기준)
  const totalPaid = invoices
    .filter((i) => i.status === 'paid')
    .reduce((s, i) => s + Number(i.total || 0), 0);
  const paidCount = invoices.filter((i) => i.status === 'paid').length;
  const totalCount = invoices.length;

  // 영수증 다운로드 — 콜백 발화 후 로딩 해제 (GET /api/billing/invoices/{id}/receipt)
  const handleReceipt = async (inv) => {
    const key = `${inv.id}_receipt`;
    setDownloading((p) => ({ ...p, [key]: true }));
    try {
      await onDownloadReceipt?.(inv);
    } finally {
      setDownloading((p) => ({ ...p, [key]: false }));
    }
  };

  // 회사 통장 송금 청구서의 증빙 칸 (pivit-work PW-3272 · history policy ««세금계산서» 링크» · «상태 «입금 대기»» 행).
  // 카드사 전표 자리에 세금계산서 · 수정 세금계산서를 나란히(앞의 것을 숨기지 않는다). 입금 대기 · 기한 지난 줄은 [입금 안내].
  const renderBankTransferProof = (inv) => {
    const st = inv.deposit?.state;
    const taxes = inv.tax_invoices ?? [];
    const waiting = st === 'awaiting' || st === 'past_due';
    if (!waiting && !taxes.length) return null;
    return (
      <div style={CELL_STACK_RIGHT_STYLE} data-testid="billing-history-tax-cell">
        {waiting && onOpenDeposit && (
          <Btn size="sm" kind="secondary" onClick={() => onOpenDeposit(inv)}>{labels.openDeposit}</Btn>
        )}
        {taxes.map((t) => {
          const modify = t.kind === 'modify';
          if (t.status === 'issuing') {
            return <span key={t.id} style={{ ...SMALL_STYLE, color: 'var(--text-tertiary)' }}>{labels.taxInvoiceIssuing}</span>;
          }
          if (t.status === 'contact') {
            return (
              <span key={t.id} style={NOTE_STYLE} data-testid="billing-history-tax-contact">
                {labels.taxInvoiceContact}{' '}
                {onSupport && (
                  <button type="button" onClick={onSupport} style={TEXT_BUTTON_STYLE}>{labels.taxInvoiceSupport}</button>
                )}
              </span>
            );
          }
          if (t.document_url) {
            return (
              <Btn key={t.id} size="sm" kind="secondary" href={t.document_url}
                onClick={onOpenTaxInvoice ? () => onOpenTaxInvoice(inv, t) : undefined}>
                {modify ? labels.modifyTaxInvoiceLink : labels.taxInvoiceLink}
              </Btn>
            );
          }
          return (
            <span key={t.id} style={NOTE_STYLE} data-testid="billing-history-tax-approval">
              {modify ? labels.modifyApprovalLine(t.approval_no) : labels.approvalLine(t.approval_no)}{' '}
              {onCopyApproval && (
                <button type="button" onClick={() => onCopyApproval(inv, t)} style={TEXT_BUTTON_STYLE}>{labels.copyApproval}</button>
              )}
            </span>
          );
        })}
      </div>
    );
  };

  const columns = [
    {
      key: 'invoiceNo',
      header: labels.tableHeaders.invoiceNo,
      // 청구번호(굵게) + 그 밑 한 줄 청구 사유 딱지 (무엇에 대한 청구인지 식별 — PW-324)
      render: (inv) => {
        const rk = reasonKey(inv);
        const badge = <StatusBadge look="text" className="ono-done-badge bill-hist-badge" tone={REASON_TONE[rk]}>{labels.billingReasons[rk]}</StatusBadge>;
        return (
          <div style={CELL_STACK_STYLE}>
            <span style={NO_NUM_STYLE}>{inv.invoice_no}</span>
            {rk === 'seat_increment' ? (
              <Tooltip content={labels.seatIncrementTooltip}><span>{badge}</span></Tooltip>
            ) : badge}
            {/* 요금제 변경 차액 줄 · 청구 주기 변경 줄 (pivit-work PW-2475 · history §2) — 좌석 라인과 합치지 않는 별도 줄.
                문구는 서버 청구서 줄 그대로다. 모양은 칸 안 작은 회색 글 */}
            {inv.plan_diff_line && (
              <Tooltip content={labels.planDiffTooltip}>
                <span data-testid="billing-history-plan-diff-line"
                  style={{ ...NOTE_STYLE, cursor: 'help' }}>{inv.plan_diff_line}</span>
              </Tooltip>
            )}
            {/* «Hey, PV 월 ₩금액» 줄 (pivit-work PW-3786 · spec-billing §2.6.3) — 계약에 넣은 Hey, PV, 좌석 라인과 합치지 않는 별도 줄.
                문구는 서버 청구서 줄 그대로 · 모양은 아래 애드온 줄과 같다 */}
            {inv.hey_pv_line && (
              <span data-testid="billing-history-hey-pv-line" style={NOTE_STYLE}>{inv.hey_pv_line}</span>
            )}
            {/* «전자결재 · 휴가 패키지» 라인 (pivit-work PW-2782 · history «애드온 라인 상세») — 좌석 라인과 합치지 않는 별도 줄 */}
            {(inv.addon_lines ?? []).map((line, idx) => (
              <span key={idx} data-testid="billing-history-addon-line" style={NOTE_STYLE}>{line}</span>
            ))}
            {inv.cycle_change_line && (
              <span data-testid="billing-history-cycle-change-line" style={NOTE_STYLE}>{inv.cycle_change_line}</span>
            )}
            {/* «갱신 조건 변경 차액 ({시작} ~ {끝})» 품목 줄 (pivit-work PW-3850) — 서버 청구서 줄 그대로, 모양은 위 줄들과 같다 */}
            {inv.adjustment_line && (
              <span data-testid="billing-history-adjustment-line" style={NOTE_STYLE}>{inv.adjustment_line}</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'period',
      header: labels.tableHeaders.period,
      // 날짜 두 개(«2026-11-29 ~ 2027-11-29» 14px ≈ 171)가 한 줄에 다 보이게 폭을 준다 — 칸 여백 양쪽 40 을 빼고 180.
      // 200 이면 안쪽 160 이라 «2027-11-…»로 잘렸다(PW-3132 · pivit-work PW-3272 1440 실측 206/200).
      width: 220,
      render: (inv) => <>{spanText(inv.period_start, inv.period_end)}</>,
    },
    {
      key: 'seats',
      header: labels.tableHeaders.seats,
      // «1,500명»(14px ≈ 45)이면 넉넉하다 — 기본 최소 폭(120 + 여백 40)을 받으면 여섯 칸 합이 1000 이라 960 틀을 넘어
      // 오른쪽 «청구서 · 전표» 칸 버튼이 가려졌다(pivit-work PW-3272). 합 = 160 · 220 · 100 · 160 · 160 · 160 = 960.
      width: 100,
      align: 'right',
      render: (inv) => labels.seatsUnit(inv.seat_count_snapshot),
    },
    {
      // 금액 (+ 환불액 라인)
      key: 'amount',
      header: labels.tableHeaders.amount,
      align: 'right',
      render: (inv) => (
        <div style={CELL_STACK_RIGHT_STYLE}>
          {/* «₩15,942,960 취소됨»이 칸 안쪽 120 보다 넓으면 «취소됨»만 아래 줄로 — 금액 숫자를 말줄임으로 자르지 않는다(pivit-work PW-3272) */}
          <span style={AMOUNT_LINE_STYLE}>
            <span>{won(inv.total)}</span>
            {/* 금액 옆 «취소됨»은 결제 뒤 전체환불로 취소된 청구서에만 — 결제 없이 취소된 줄(입금 대기 취소 · 카드로 결제해 닫힌 송금)은
                상태 칸 «취소됨» 하나(screen-billing-history.policy 엣지 «취소됨 · 수금불가 건 표시» · pivit-work PW-3528) */}
            {isRefundedVoid(inv) && (
              <span style={SMALL_STYLE}>{labels.voidNote}</span>
            )}
          </span>
          {refundsOf(inv).map((r, i) => (
            <RefundAmountLine key={i} refund={r} labels={labels} />
          ))}
          {/* 받기 전 «환불 승인» — 위 «환불 예정» 줄과 같은 크기·색(history policy §2 · PW-2525) */}
          {inv.refund_approval && (
            <div data-testid="billing-history-approval-amount" style={AMOUNT_SMALL_STYLE}>
              {labels.refundApprovalAmount(inv.refund_approval.amount)}
            </div>
          )}
        </div>
      ),
    },
    {
      // 상태 딱지 (+ 환불 딱지)
      key: 'status',
      // 열 머리 ⓘ — 환불 승인·환불 실패 설명을 줄마다 되풀이하지 않고 한 번만(§7.1-A). ⓘ 는 정렬을 바꾸지 않는다
      header: labels.statusHeadInfo
        ? <HeadInfo label={labels.tableHeaders.status} info={labels.statusHeadInfo} infoLabel={labels.headInfoLabel(labels.tableHeaders.status)} testId="billing-history-status-info" />
        : labels.tableHeaders.status,
      render: (inv) => {
        // 회사 통장 송금 — 입금 대기(앰버) · 만료(회색 · 미납이 아니다) · 기한 지난 갱신·구성원 추가는 «미결제» 그대로(PW-3272)
        const depositState = inv.deposit?.state;
        const statusKey = depositState === 'awaiting' ? 'awaiting' : depositState === 'expired' ? 'expired' : inv.status;
        const tone = depositState === 'awaiting' ? 'warning'
          : depositState === 'expired' ? 'neutral'
            : STATUS_TONE[inv.status] || STATUS_TONE.void;
        const statusLabel = labels.statusLabels[statusKey] || labels.statusLabels.open;
        const partialReceived = inv.deposit && inv.deposit.received_amount > 0
          && (depositState === 'awaiting' || depositState === 'past_due');
        // 전액 환불이 끝난 청구서는 «결제완료»를 그리지 않는다(PW-2213) — 돌려받은 돈이 결제된 것으로
        // 읽혔다. 부분환불·처리 중·실패는 결제완료 밑에 환불 딱지(policy §2: 부분환불 상태는 결제완료 그대로).
        const refunds = refundsOf(inv);
        const fullyRefunded = refunds.some((r) => refundMetaKey(r) === 'completed_full');
        const approval = inv.refund_approval;
        const approvalBlocked = approval?.receivable === false;
        // 한 칸에 배지는 합쳐 둘까지 + «외 N»(말풍선에 나머지 «{배지} — {사유}») — 급한 것(환불 실패 · 환불 승인) 먼저 (§7.1 E-4)
        const items = [
          !fullyRefunded && {
            key: 'status',
            text: statusLabel,
            node: <StatusBadge look="text" className="ono-done-badge bill-hist-badge" tone={tone}>{statusLabel}</StatusBadge>,
          },
          ...refunds.map((r, i) => refundBadgeItem(r, labels, i)),
          approval && {
            key: 'approval',
            text: [labels.refundApprovalLabel, refundReasonText(labels, approval.reason)].filter(Boolean).join(': '),
            urgent: canReceiveRefund,
            node: (
              // 받기 전 «환불 승인» 딱지 — 사유와 안내(+문의 번호)는 말풍선 (PW-2525 · history policy §2·§4·§6)
              <Tooltip content={[
                refundReasonText(labels, approval.reason),
                approval.inquiry_no
                  ? `${labels.refundApprovalNote} ${labels.refundApprovalInquiry(approval.inquiry_no)}`
                  : labels.refundApprovalNote,
              ].filter(Boolean).join(' · ')}>
                <StatusBadge className="ono-done-badge" tone="info" tabIndex={0} data-testid="billing-history-approval-badge">
                  {labels.refundApprovalLabel}
                </StatusBadge>
              </Tooltip>
            ),
          },
        ].filter(Boolean);
        return (
          <div style={CELL_STACK_STYLE}>
            <BadgeCap items={items} moreLabel={labels.moreBadges} testId="billing-history-status-badges" />
            {/* 거둔 갱신 청구서의 사유 «갱신 조건 변경» · «청구 주기 변경 취소» (pivit-work PW-3850 · PW-3851 · history.policy §7) — 같은 칸 보조 줄 모양 */}
            {inv.close_note && (
              <span data-testid="billing-history-close-note" style={NOTE_STYLE}>{inv.close_note}</span>
            )}
            {partialReceived && (
              <span data-testid="billing-history-deposit-partial" style={NOTE_STYLE}>
                {labels.depositPartialLine(inv.deposit.received_amount, inv.deposit.remaining_amount)}
              </span>
            )}
            {refunds.map((r, i) => (
              <RefundAccountButton key={i} refund={r} labels={labels}
                onEditRefundAccount={role !== 'hr_admin' && onEditRefundAccount ? (ref) => onEditRefundAccount(inv, ref) : undefined} />
            ))}
            {/* [환불 받기] — 결제 권한자에게만, 같은 결제에 처리 중인 다른 환불이 있으면 꺼짐 + 말풍선. 행에 그대로 둔다 */}
            {approval && canReceiveRefund && (
              <Tooltip content={approvalBlocked ? labels.receiveRefundBlocked : null}>
                <Button variant="secondary" size="sm" disabled={approvalBlocked}
                  data-testid="billing-history-receive-refund"
                  onClick={() => openReceive(inv)}>
                  {labels.receiveRefundButton}
                </Button>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      // 영수증(카드매출전표) — 세금계산서 미발행(spec §5.1). 버튼은 작게 오른쪽 맞춤(시안 ㊱)
      key: 'receipt',
      header: labels.tableHeaders.receipt,
      align: 'right',
      render: (inv) => {
        // 회사 통장 송금 청구서를 카드로 낸 줄(`paid_by_card` — 결제 실패 재결제 · 기한 전 [카드로 결제], pivit-work PW-3870)은
        // 증빙이 카드매출전표다 — 카드 줄과 같은 [영수증] · [카드사 전표] 뒤에 세금계산서 · 수정 세금계산서를 나란히.
        if (inv.collection_method === 'bank_transfer' && !inv.paid_by_card) return renderBankTransferProof(inv);
        const bankProof = inv.collection_method === 'bank_transfer' ? renderBankTransferProof(inv) : null;
        const isReceiptDownloading = !!downloading[`${inv.id}_receipt`];
        // 결제 뒤 전체환불로 취소된 청구서도 결제 때 받은 전표는 남긴다 — 환불 증빙도 그 전표다.
        // [청구서] 자리는 «—» (screen-billing-history.policy §2 · pivit-work PW-2206)
        const refundedVoid = isRefundedVoid(inv);
        // [청구서](55) + [카드사 전표](79) 가 칸 안쪽 120 보다 넓다 — 넘칠 때만 다음 줄로 내려 잘리지 않게(pivit-work PW-3272 1440 실측)
        return inv.status === 'paid' || refundedVoid ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-sm)', alignItems: 'center', justifyContent: 'flex-end' }}>
            {inv.status === 'paid' ? (
              <Btn size="sm" kind="secondary"
                disabled={isReceiptDownloading}
                onClick={() => handleReceipt(inv)}>
                {isReceiptDownloading ? labels.receiptDownloading : labels.receiptButton}
              </Btn>
            ) : null}
            {/* 결제사(토스)가 발급한 공식 카드매출전표 — 주소가 없는 결제(개발용 가짜 결제)는 그리지 않는다 */}
            {inv.pg_receipt_url && (
              <Btn size="sm" kind="secondary" href={inv.pg_receipt_url}>
                {labels.pgReceiptLink}
              </Btn>
            )}
            {bankProof}
          </div>
        ) : bankProof;
      },
    },
  ];

  return (
    <BillingPage width={BILLING_PAGE_WIDTH.history}>
      <BillingPageHead
        title={labels.pageTitle}
        titleAside={role === 'hr_admin' ? <StatusBadge className="ono-done-badge" tone="neutral">{labels.viewOnly}</StatusBadge> : undefined}
        description={[labels.pageSubtitle]}
      />

      {/* 상단 숫자 칸 — 흰 판 하나 안 세 칸(시안 ㉞). 내역 있을 때만 */}
      {invoices.length > 0 && (
        <StatStrip
          testId="billing-history-stats"
          items={[
            { key: 'totalPaid', label: labels.summaryTotalPaid, value: won(totalPaid) },
            { key: 'paidCount', label: labels.summaryPaidCount, value: labels.countUnit(paidCount) },
            { key: 'totalCount', label: labels.summaryTotalCount, value: labels.countUnit(totalCount) },
          ]}
        />
      )}

      {/* 상태 필터 — 디자이너 세그먼트 + 오른쪽 «N건»(지금 보이는 줄 수) */}
      <div style={FILTER_ROW_STYLE}>
        <SegmentedControl
          items={FILTER_TABS.map((tab) => ({
            value: tab.key,
            label: labels.filterTabs[tab.labelKey],
            testId: `billing-history-filter-${tab.key}`,
          }))}
          value={filterKey}
          onChange={setFilterKey}
        />
        {invoices.length > 0 && (
          <span data-testid="billing-history-filter-count" style={FILTER_COUNT_STYLE}>
            {labels.countUnit(filteredInvoices.length)}
          </span>
        )}
      </div>

      {/* 청구 내역 표 / 빈 상태 */}
      {invoices.length === 0 && loadFailed ? (
        <Panel>
          <div data-testid="billing-history-load-failed" role="alert" style={CENTER_STYLE}>
            <div style={CENTER_TITLE_STYLE}>{labels.loadFailedTitle}</div>
            <div style={CENTER_DESC_STYLE}>{labels.loadFailedDesc}</div>
            <Btn size="sm" kind="secondary" onClick={onRetry}>{labels.loadFailedRetry}</Btn>
          </div>
        </Panel>
      ) : invoices.length === 0 ? (
        <Panel>
          <div style={CENTER_STYLE}>
            <div style={{ display: 'flex', color: 'var(--text-tertiary)' }}><FileTextGlyph size={36} /></div>
            <div style={CENTER_TITLE_STYLE}>{labels.emptyTitle}</div>
            <div style={CENTER_DESC_STYLE}>{labels.emptyDesc}</div>
            <Btn size="sm" onClick={onViewPlans}>{labels.emptyCta}</Btn>
          </div>
        </Panel>
      ) : (
        <FrameTable
          testId="billing-history-table"
          ariaLabel={labels.pageTitle}
          columns={billingReadableHeads(columns)}
          rows={filteredInvoices}
          rowKey={(inv) => inv.id}
          empty={labels.noFilterResult}
        />
      )}

      {/* [환불 받기] 확인 창 — 공용 창 틀(ModalShell). body 직속 포털이라 왼쪽 메뉴까지 덮는다.
          겹침 순서는 같은 «결제·구독» 화면의 요금제 변경 확인 창과 같은 1000. 금액은 서버 값 그대로다(policy §5).
          버튼 줄은 틀 기본 버튼 모양(1:1 · 높이 44 · `.tl-group-modal-btn`) — 시험이 쓰는 이름표를 남기려 공용 Button 으로 그린다 */}
      {receiveTarget && (
        <ModalShell
          title={labels.receiveModal.title}
          titleId="billing-receive-refund-title"
          closeLabel={labels.receiveModal.close}
          onClose={closeReceive}
          busy={receiveBusy}
          zIndex={1000}
          className="adm-shell"
          testId="billing-receive-refund-modal"
          footer={
            <>
              <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" disabled={receiveBusy} onClick={closeReceive}
                data-testid="billing-receive-refund-cancel">
                {labels.receiveModal.cancel}
              </Button>
              <Button className="tl-group-modal-btn tl-group-modal-btn-primary" disabled={receiveBusy}
                onClick={() => { void confirmReceive(); }}
                data-testid="billing-receive-refund-submit">
                {receiveBusy
                  ? labels.receiveModal.busy
                  : receiveFailed ? labels.receiveModal.retry : labels.receiveModal.confirm}
              </Button>
            </>
          }
        >
          <Stack gap="xl">
            <div style={KV_LIST_STYLE}>
              {[
                [labels.receiveModal.invoiceNo, receiveTarget.inv.invoice_no],
                [labels.receiveModal.paidAt, receiveTarget.inv.paid_at || ''],
                [labels.receiveModal.total, won(receiveTarget.inv.total)],
                [labels.receiveModal.reason, refundReasonText(labels, receiveTarget.approval.reason)],
              ].map(([label, value]) => (
                <div key={label} style={KV_ROW_STYLE}>
                  <span>{label}</span>
                  <span style={KV_VALUE_STYLE}>{value}</span>
                </div>
              ))}
              <div style={KV_TOTAL_STYLE}>
                <span>{labels.receiveModal.amount}</span>
                <span data-testid="billing-receive-refund-amount" style={{ textAlign: 'right', fontWeight: 700 }}>
                  {won(receiveTarget.approval.amount)}
                  <span style={{ ...SMALL_STYLE, display: 'block' }}>
                    {labels.receiveModal.vatNote(receiveTarget.approval.vat_amount)}
                  </span>
                </span>
              </div>
            </div>
            <NoticeLines tone="muted" lines={[labels.receiveModal.pgNote, labels.receiveModal.subscriptionNote]} />
            {receiveFailed && (
              <div role="alert" data-testid="billing-receive-refund-error"
                style={{ fontSize: 'var(--font-size-text-sm)', color: 'var(--text-error-primary)' }}>
                {labels.receiveModal.failed}
              </div>
            )}
          </Stack>
        </ModalShell>
      )}
    </BillingPage>
  );
}
