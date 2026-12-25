import { useState } from 'react';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Button from '../shared/Button.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import FormField from '../shared/FormField.jsx';
import TextInput from '../shared/TextInput.jsx';
import Select from '../shared/Select.jsx';
import { AlertCircleGlyph, AlertTriangleGlyph, CheckGlyph } from '../shared/lineIcons.jsx';
import { NoticeLines, Panel } from '../frames/index.js';
import { BillingLoading, BillingNotice, BillingPage, BillingPageHead } from './kit/BillingSurface.jsx';
import { BILLING_PAGE_WIDTH } from './kit/billingPageWidth.js';
import { won, seatNum } from '../shared/money.js';
import { resolveKoreanParticles as kp } from '../shared/koreanParticle.js';

// ─────────────────────────────────────────────────────────────
// 결제·구독 — 입금 안내 (BillingDepositCanvas)  /admin/billing/deposit  (pivit-work PW-3272)
// 기획 화면 pivit-specs `L. 결제-구독/screen-billing-deposit.html`(25상태 중 여는 20) · 정책 `screen-billing-deposit.policy.md`.
// 새 시각 언어를 만들지 않는다 — 결제하기(BillingCheckoutCanvas)와 같은 폭 · 흰 판(Panel) · 줄(Row) · 상태 띠(BillingNotice) ·
// 공용 Button · StatusBadge · ConfirmModal 을 쓴다(기획 HTML 머리 주석 «CheckoutScreen 과 같은 폭 560 · Card»).
//
// 서버 호출 · 날짜 계산은 앱이 한다. 캔버스는 받은 값을 그리고 누르면 콜백만 부른다. 날짜 글(«2026-07-03 (금) 23:59 · 6일 남음»)도
// 앱이 사용자 시간대로 만들어 넘긴다 — 캔버스가 브라우저 시계로 따로 세지 않는다.
// ─────────────────────────────────────────────────────────────

const DEFAULT_LABELS = {
  title: '입금 안내',
  loadingAria: '입금 안내를 불러오는 중',
  loadFail: '입금 안내를 불러오지 못했습니다. 계좌번호와 금액은 메일로도 보내 드렸습니다.',
  retry: '다시 시도',
  emptyTitle: '입금을 기다리는 청구서가 없습니다',
  goOverview: '구독 현황으로',
  goHistory: '청구 내역',
  goPlans: '플랜으로',
  badge: {
    awaiting: '입금 대기',
    awaitingRenewal: '입금 대기 · 갱신',
    awaitingSeatAdd: '입금 대기 · 구성원 추가',
    // 갱신 조건 변경 차액 청구서 (pivit-work PW-3850)
    awaitingRenewalDiff: '입금 대기 · 갱신 조건 변경 차액',
    partial: '일부 받음',
    reviewing: '입금 살펴보는 중',
    checking: '입금 확인 중',
    confirmed: '입금 확인',
    expired: '만료',
    pastDue: '결제 실패',
  },
  amountLabel: '보내실 금액 (부가세 포함)',
  amountLabelRenewal: '입금하실 금액 (부가세 포함)',
  amountLabelPartial: (received) => `${won(received)}을 받았습니다 · 남은 금액 (부가세 포함)`,
  accountHolder: (bank, holder) => `${bank} · 예금주 ${holder}`,
  copyAccount: '계좌번호 복사',
  rowInvoiceTotal: '청구서 금액',
  rowReceivedAt: '받은 날',
  rowDue: '입금 기한',
  rowSenderName: '보내실 이름',
  senderNames: (company, alias) => (alias ? `${company} 또는 ${alias}` : company),
  changeSenderName: '보내실 이름 바꾸기',
  rowSummary: '결제 내용',
  rowStarts: '시작되는 날',
  startsValue: '입금이 확인된 날부터 1년',
  rowPeriod: '이용 기간',
  rowSubtotal: '소계',
  rowVat: '부가세 (10%)',
  rowTaxInvoice: '세금계산서',
  // 끼운 값 뒤 조사는 그 값의 끝소리로 고른다(«(으)로»)
  taxInvoiceLater: (email) => kp(`입금이 확인되면 ${email}(으)로 보냅니다`),
  taxInvoiceSent: (email, date) => kp(`${email}(으)로 보냈습니다 · ${date}`),
  taxInvoiceIssuing: '세금계산서를 발급하고 있습니다. 발급되면 메일로 보내 드립니다.',
  viewTaxInvoice: '세금계산서 보기',
  approvalLine: (no) => `세금계산서 · 승인번호 ${no}`,
  copyApproval: '복사',
  approvalHint: (email) => kp(`${email}(으)로 보내 드렸습니다. 홈택스에서 승인번호로 확인하실 수 있습니다.`),
  checkDeposit: '입금 확인',
  checking: '확인하는 중...',
  cancelWaiting: '입금 대기 취소',
  changeMethod: '결제 방법 바꾸기',
  registerCard: '카드 등록하기',
  notes: {
    autoMatch: '보내실 이름과 금액이 맞으면 자동으로 확인됩니다. 다른 이름으로 보내신다면 먼저 바꿔 주세요.',
    split: '나눠 보내셔도 합계가 같아지면 확인됩니다. 전액이 확인된 뒤에 시작됩니다.',
    starts: (plan) => `송금하시면 보통 30분 안에 자동으로 확인되어 바로 ${plan}가 시작되고 메일을 보내 드립니다. 은행 점검 시간에는 늦어질 수 있습니다.`,
    noCashReceipt: '현금영수증은 발급되지 않습니다.',
    expiresNoDebt: '기한이 지나면 이 청구서는 만료되고 요금은 남지 않습니다.',
    expiresPrepay: '기한이 지나면 청구서가 만료되고 수정 세금계산서를 보내 드립니다.',
    partialStarts: (plan) => `남은 금액을 보내 주시면 자동으로 확인되어 바로 ${plan}가 시작됩니다.`,
    partialExpires: '기한까지 남은 금액이 들어오지 않으면 청구서가 만료되고 받은 금액은 돌려 드립니다.',
    // 갱신 조건 변경 차액 청구서는 만료되지 않는다 — 기한이 지나면 결제 실패 · 7일 유예 (pivit-work PW-3850 · payment-methods §5-3 ②)
    renewalDiffPartial: '남은 금액을 보내 주시면 자동으로 확인됩니다.',
    renewalDiffDue: '기한까지 입금되지 않으면 결제 실패로 바뀌고, 7일 뒤 유료 기능이 잠깁니다.',
    renewalSeats: '좌석은 청구서를 낸 날 기준입니다. 그 뒤 늘어난 구성원은 다음 청구에 반영됩니다.',
    renewalEarly: '먼저 입금하셔도 새 기간은 갱신일부터 시작됩니다.',
    renewalTax: (email) => kp(`송금하시면 보통 30분 안에 자동으로 확인되고, ${email}(으)로 전자세금계산서를 보내 드립니다.`),
    seatAddTax: '송금하시면 보통 30분 안에 자동으로 확인되고, 전자세금계산서를 보내 드립니다.',
    seatAddCard: '카드를 등록하시면 다음부터 구성원이 늘 때 카드로 바로 결제됩니다.',
    // 연간 좌석 추가 청구서 (pivit-work PW-3506 · checkout policy §2-F «입금이 확인된 순간 열림 · 기한(7일)이 지나면 청구서만 만료»)
    annualSeatsSplit: '나눠 보내셔도 합계가 같아지면 확인됩니다. 전액이 확인된 뒤에 좌석이 열립니다.',
    annualSeatsOpens: (n) => `송금하시면 보통 30분 안에 자동으로 확인되어 바로 ${seatNum(n)}석이 열리고 메일을 보내 드립니다. 은행 점검 시간에는 늦어질 수 있습니다.`,
    annualSeatsPartial: (n) => `남은 금액을 보내 주시면 자동으로 확인되어 바로 ${seatNum(n)}석이 열립니다.`,
    annualSeatsExpires: '기한이 지나면 이 청구서만 만료되고 구매한 좌석은 그대로입니다.',
  },
  renewalWarnTitle: (date) => `${date}에 구독이 갱신됩니다.`,
  renewalWarnBody: '그날 23:59까지 입금되지 않으면 결제 실패로 바뀌고, 7일 뒤 유료 기능이 잠깁니다.',
  feedDelayedTitle: '입금 확인이 늦어지고 있습니다.',
  feedDelayedBody: '기한 안에 보내셨으면 만료되지 않습니다.',
  checkingTitle: '아직 입금이 확인되지 않았습니다',
  checkingBody: '송금하시면 보통 30분 안에 자동으로 확인됩니다. 송금하셨다면 취소하지 말고 기다려 주세요. 기한 안에 보내셨으면 확인이 늦어도 만료되지 않습니다.',
  checkingHint: '2시간이 지나도 바뀌지 않으면 이체 확인증과 함께 문의해 주세요.',
  viewDeposit: '입금 안내 보기',
  support: '고객지원 문의',
  reviewingTitle: '입금을 살펴보고 있습니다',
  reviewingBody: '보내신 이름이나 금액이 청구서와 달라 운영팀이 영업일에 확인해 메일로 알려 드립니다. 그동안 청구서는 만료되지 않습니다.',
  confirmedTitle: '입금이 확인되었습니다',
  confirmedSummary: (summary) => `${summary} · 오늘부터 이용하실 수 있습니다.`,
  confirmedTax: (email) => kp(`전자세금계산서를 ${email}(으)로 보내 드렸습니다. 청구 내역에서도 보실 수 있습니다.`),
  expiredTitle: '청구서가 만료되었습니다',
  expiredBody: '남은 요금은 없습니다. 다시 결제하시려면 새 청구서를 받아 주세요. 금액은 지금 구성원 수와 단가로 다시 계산됩니다.',
  expiredBodyPrepay: '수정 세금계산서를 보내 드렸습니다. 남은 요금은 없습니다. 다시 결제하시려면 새 청구서를 받아 주세요. 금액은 지금 구성원 수와 단가로 다시 계산됩니다.',
  expiredRefundNote: '기한이 지난 뒤 송금하셨다면 보내신 계좌로 돌려 드립니다.',
  reissueInvoice: '청구서 다시 받기',
  reissuing: '청구서를 만드는 중...',
  pastDueTitleRenewal: '갱신 요금이 입금되지 않았습니다',
  pastDueTitleSeatAdd: '구성원 추가 요금이 입금되지 않았습니다',
  pastDueTitleRenewalDiff: '갱신 조건 변경 차액이 입금되지 않았습니다',
  pastDueBodyRenewal: (lockDate) => `${lockDate}까지 입금하지 않으면 유료 기능이 잠깁니다(데이터는 보존됩니다). 입금 안내의 같은 통장으로 같은 금액을 보내 주세요.`,
  pastDueBodySeatAdd: (lockDate) => `${lockDate}까지 입금하지 않으면 유료 기능이 잠깁니다(데이터는 보존됩니다). 늘어난 구성원은 그대로 이용하실 수 있습니다. 입금 안내의 같은 통장으로 같은 금액을 보내 주세요.`,
  payByCard: '카드로 결제',
  cancelTitle: '입금 대기를 취소할까요?',
  cancelBody: '이 계좌로는 더 입금하실 수 없습니다. 결제 화면에서 다른 방법을 고르실 수 있습니다.',
  cancelBodyPrepay: '보내 드린 세금계산서는 취소되고 수정 세금계산서를 보내 드립니다. 송금하셨다면 취소하지 말고 기다려 주세요.',
  cancelBodyPartial: (received) => `받은 ${won(received)}은 돌려 드립니다. 운영팀이 연락드리겠습니다.`,
  close: '닫기',
  senderTitle: '보내실 이름',
  senderCompany: '사업자명',
  senderAliasLabel: '다른 이름으로 보내시나요?',
  senderAliasPlaceholder: '통장에 찍히는 이름',
  senderAliasHint: '통장에 찍히는 이름을 적어 주세요. 다음 청구서에도 이 이름을 함께 씁니다. 이미 보내셨다면 운영팀이 확인해 알려 드립니다.',
  save: '저장',
  saving: '저장하는 중...',
  cancel: '취소',
  refundTitle: '환불 받을 계좌',
  refundTitleEdit: '환불 받을 계좌 고치기',
  refundAmountLine: (amount) => `환불 예정 금액 ${won(amount)} · 운영팀이 이 계좌로 송금합니다. 요청하신 날부터 3영업일 안에 끝납니다.`,
  refundAmountLineEdit: (amount, bank, last4) => `환불 예정 금액 ${won(amount)} · 지금 계좌 · ${bank} 끝 네 자리 ${last4}. 저장하신 날부터 3영업일 안에 운영팀이 새 계좌로 송금합니다.`,
  refundBank: '은행',
  refundBankPlaceholder: '은행을 고르세요',
  refundAccountNo: '계좌번호',
  refundAccountNoPlaceholder: '숫자만 입력',
  refundHolder: '예금주',
  refundHolderHint: '사업자등록증의 상호와 같은 예금주를 적어 주세요. 다르면 환불되지 않습니다.',
  refundSubmit: '환불 요청',
  refundSave: '계좌 저장',
};

function mergeLabels(provided) {
  if (!provided) return DEFAULT_LABELS;
  return {
    ...DEFAULT_LABELS,
    ...provided,
    badge: { ...DEFAULT_LABELS.badge, ...(provided.badge ?? {}) },
    notes: { ...DEFAULT_LABELS.notes, ...(provided.notes ?? {}) },
  };
}

/** 이름표 + 값 한 줄 — 결제하기 «주문 요약» 줄(BillingCheckoutCanvas Row)과 같은 값. */
function Row({ label, value, testId }) {
  return (
    <div style={ROW_STYLE} data-testid={testId}>
      <span style={{ minWidth: 0 }}>{label}</span>
      <span style={ROW_VALUE_STYLE}>{value}</span>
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
const ROW_VALUE_STYLE = {
  minWidth: 0,
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'flex-end',
  flexWrap: 'wrap',
  gap: 'var(--spacing-md)',
  textAlign: 'right',
  color: 'var(--text-primary)',
  overflowWrap: 'anywhere',
};
/** 큰 금액 · 가운데 제목 — 결제하기 완료 제목(SUCCESS_TITLE_STYLE)과 같은 크기 · 굵기. */
const AMOUNT_STYLE = {
  fontSize: 'var(--font-size-display-xs)',
  lineHeight: 'var(--line-height-display-xs)',
  fontWeight: 700,
  color: 'var(--text-primary)',
};
const TITLE_STYLE = { ...AMOUNT_STYLE };
/** 칸 이름 · 설명 글 — 꼭 읽을 글이라 흐린 회색이 아니라 보조 글(--text-secondary). */
const LABEL_STYLE = {
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 'var(--line-height-text-sm)',
  color: 'var(--text-secondary)',
};
const ACCOUNT_NO_STYLE = {
  fontSize: 'var(--font-size-text-lg)',
  lineHeight: 'var(--line-height-text-lg)',
  fontWeight: 700,
  color: 'var(--text-primary)',
  overflowWrap: 'anywhere',
};
const ACCOUNT_STYLE = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 'var(--spacing-lg)',
  flexWrap: 'wrap',
  padding: 'var(--spacing-lg)',
  borderRadius: 'var(--radius-md)',
  background: 'var(--bg-secondary)',
};
/** 안내 점 목록 — 결제하기 «결제 조건 요약» 목록(TERMS_LIST_STYLE)과 같은 값. */
const NOTE_LIST_STYLE = {
  margin: 0,
  paddingLeft: 'var(--spacing-xl)',
  fontSize: 'var(--font-size-text-xs)',
  color: 'var(--text-secondary)',
  lineHeight: 1.7,
};
const ACTIONS_STYLE = { display: 'flex', gap: 'var(--spacing-md)', flexWrap: 'wrap' };
const CENTER_STYLE = { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 'var(--spacing-md)' };
const CONFIRMED_MARK_STYLE = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 56,
  height: 56,
  borderRadius: '50%',
  background: 'var(--utility-green-50)',
  color: 'var(--utility-green-600)',
};

function badgeFor(deposit, view, L) {
  if (view === 'checking') return { tone: 'progress', text: L.badge.checking };
  // 결제 실패 청구서의 [입금 안내 보기] — 계좌 · 금액은 입금 대기 모양으로 그리되 딱지는 «결제 실패» 그대로 (pivit-work PW-3272)
  if (deposit.pastDueDetail) return { tone: 'danger', text: L.badge.pastDue };
  switch (deposit.state) {
    case 'partial': return { tone: 'warning', text: L.badge.partial };
    case 'reviewing': return { tone: 'progress', text: L.badge.reviewing };
    case 'confirmed': return { tone: 'success', text: L.badge.confirmed };
    case 'expired': return { tone: 'neutral', text: L.badge.expired };
    case 'past_due': return { tone: 'danger', text: L.badge.pastDue };
    default:
      if (deposit.kind === 'renewal') return { tone: 'warning', text: L.badge.awaitingRenewal };
      if (deposit.kind === 'seat_add') return { tone: 'warning', text: L.badge.awaitingSeatAdd };
      if (deposit.kind === 'renewal_diff') return { tone: 'warning', text: L.badge.awaitingRenewalDiff };
      return { tone: 'warning', text: L.badge.awaiting };
  }
}

function TaxInvoiceLines({ deposit, L, onOpenTaxInvoice, onCopyApproval }) {
  const issued = (deposit.taxInvoices ?? []).filter((t) => t.status === 'issued');
  if (!issued.length) return null;
  return (
    <Stack gap="sm">
      {issued.map((t) => (t.documentUrl ? (
        <div key={t.id}>
          <Button variant="secondary" size="sm" onClick={() => onOpenTaxInvoice?.(t)} data-testid="deposit-tax-invoice-open">
            {L.viewTaxInvoice}
          </Button>
        </div>
      ) : (
        <Stack gap="xxs" key={t.id}>
          <div style={ROW_VALUE_STYLE} data-testid="deposit-tax-invoice-approval">
            <span>{L.approvalLine(t.approvalNo)}</span>
            <Button variant="ghost" size="sm" onClick={() => onCopyApproval?.(t)}>{L.copyApproval}</Button>
          </div>
          <span style={LABEL_STYLE}>{L.approvalHint(deposit.recipientEmail)}</span>
        </Stack>
      )))}
    </Stack>
  );
}

/** 보내실 이름 바꾸기 — 들어올 때마다 지금 적힌 별칭에서 시작한다([취소]로 나갔다 오면 적던 값은 버린다 · 정책 §4). */
function SenderNameForm({ L, companyName, initialAlias, saving, error, onSave, onCancel }) {
  const [alias, setAlias] = useState(initialAlias);
  return (
    <Panel title={L.senderTitle}>
      <Stack gap="lg">
        <Row label={L.senderCompany} value={companyName} />
        <FormField label={L.senderAliasLabel} hint={L.senderAliasHint} error={error || undefined}>
          <TextInput value={alias} maxLength={40} placeholder={L.senderAliasPlaceholder}
            onChange={(e) => setAlias(e.target.value.slice(0, 40))} data-testid="deposit-sender-alias" />
        </FormField>
        <div style={ACTIONS_STYLE}>
          <Button variant="primary" size="sm" disabled={saving}
            onClick={() => onSave?.(alias.trim())} data-testid="deposit-sender-save">
            {saving ? L.saving : L.save}
          </Button>
          <Button variant="secondary" size="sm" disabled={saving} onClick={onCancel}>{L.cancel}</Button>
        </div>
      </Stack>
    </Panel>
  );
}

/** 환불 받을 계좌 · 고치기 — 은행 · 예금주는 채워 오고 계좌번호는 늘 비어 있다(지금 계좌는 끝 네 자리만 · 정책 §2). */
function RefundAccountForm({ L, refund, saving, error, onSubmit, onCancel }) {
  const [bank, setBank] = useState(refund.bankName ?? '');
  const [accountNo, setAccountNo] = useState('');
  const [holder, setHolder] = useState(refund.holder ?? '');
  const edit = refund.mode === 'edit';
  const ready = !!bank && accountNo.length > 0 && holder.trim().length > 0;
  return (
    <Panel title={edit ? L.refundTitleEdit : L.refundTitle}>
      <Stack gap="lg">
        <span style={LABEL_STYLE}>
          {edit
            ? L.refundAmountLineEdit(refund.amount, refund.currentBankLabel, refund.currentLast4)
            : L.refundAmountLine(refund.amount)}
        </span>
        <FormField label={L.refundBank}>
          <Select value={bank} placeholder={L.refundBankPlaceholder} options={refund.bankOptions ?? []}
            onChange={(e) => setBank(e.target.value)} data-testid="deposit-refund-bank" />
        </FormField>
        <FormField label={L.refundAccountNo}>
          <TextInput value={accountNo} inputMode="numeric" maxLength={20} placeholder={L.refundAccountNoPlaceholder}
            onChange={(e) => setAccountNo(e.target.value.replace(/\D/g, '').slice(0, 20))} data-testid="deposit-refund-account-no" />
        </FormField>
        <FormField label={L.refundHolder} hint={L.refundHolderHint} error={error || undefined}>
          <TextInput value={holder} maxLength={60} onChange={(e) => setHolder(e.target.value.slice(0, 60))}
            data-testid="deposit-refund-holder" />
        </FormField>
        <div style={ACTIONS_STYLE}>
          <Button variant="primary" size="sm" disabled={!ready || saving}
            onClick={() => onSubmit?.({ bankName: bank, accountNo, holder: holder.trim() })}
            data-testid="deposit-refund-submit">
            {saving ? L.saving : edit ? L.refundSave : L.refundSubmit}
          </Button>
          <Button variant="secondary" size="sm" disabled={saving} onClick={onCancel}>{L.cancel}</Button>
        </div>
      </Stack>
    </Panel>
  );
}

export default function BillingDepositCanvas({
  /** 'loading' | 'error' | 'none' | 'deposit' | 'checking' | 'senderName' | 'refundAccount' */
  view = 'loading',
  /**
   * 서버 입금 안내 값(앱이 날짜 글을 만들어 넣는다).
   * `{ state, kind, prepay, planName, total, subtotal, vat, receivedAmount, remainingAmount, receivedAtLabel, dueLabel,
   *    account:{bank,accountNo,holder}, senderNames:{companyName,alias}, summary, periodLabel, renewalDateLabel,
   *    lockDateLabel, cardPayable, recipientEmail, taxInvoices:[{id,kind,status,issuedDateLabel,documentUrl,approvalNo}], feedDelayed }`
   * `contract` — 운영자가 낸 계약 고객사 청구서(pivit-work PW-4219). 문장은 앱이 다 만들어 넘긴다.
   *   `{ topNote, notes, periodLabel, checkingBody, confirmedSummary, expiredLines }`. [입금 대기 취소] · [청구서 다시 받기] 대신 [고객지원 문의].
   */
  deposit = null,
  /** 환불 받을 계좌 `{ mode:'new'|'edit', amount, bankOptions:[{value,label}], bankName, holder, currentBankLabel, currentLast4 }` */
  refund = null,
  /** 누른 버튼의 기다림 — `{ check, cancel, reissue, save }` */
  busy = {},
  /** 저장 실패 문구(보내실 이름 · 환불 계좌) — 값은 그대로 두고 폼 아래에 보인다 */
  formError = '',
  labels: providedLabels,
  onRetry,
  onCopyAccount,
  onCheck,
  onCancelWaiting,
  onChangeSenderName,
  onSaveSenderName,
  onCancelSenderName,
  onReissueInvoice,
  onChangeMethod,
  onRegisterCard,
  onPayByCard,
  onViewDeposit,
  onSupport,
  onGoOverview,
  onGoHistory,
  onGoPlans,
  onOpenTaxInvoice,
  onCopyApproval,
  onSubmitRefund,
  onCancelRefund,
  testId = 'billing-deposit',
  /**
   * 머리(제목) 없이 청구서 카드만 — 입금을 기다리는 청구서가 둘 이상일 때 둘째 장부터 같은 화면 아래에 겹쳐 그린다
   * (pivit-work PW-3970 · screen-billing-deposit.policy §1 «상태» ⇒ «청구서 카드를 여러 장»).
   */
  hideHead = false,
  /** 읽기만 — 내용과 옮겨 가는 버튼은 두고, 돈·청구서를 바꾸는 버튼만 세우지 않는다(대표 보기 · pivit-work PW-3583) */
  readOnly = false,
}) {
  const L = mergeLabels(providedLabels);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (view === 'loading') {
    return <BillingLoading title={hideHead ? null : L.title} width={BILLING_PAGE_WIDTH.checkout} ariaLabel={L.loadingAria} testId={`${testId}-loading`} />;
  }

  const head = hideHead ? null : <BillingPageHead title={L.title} />;

  if (view === 'error') {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-error`}>
        {head}
        <BillingNotice
          tone="bad"
          role="alert"
          icon={<AlertCircleGlyph size={16} />}
          title={L.loadFail}
          actions={<Button variant="secondary" size="sm" onClick={onRetry}>{L.retry}</Button>}
        />
      </BillingPage>
    );
  }

  // 환불 받을 계좌는 입금 안내(deposit) 없이 선다 — 청구 내역 [계좌 고치기]에서 환불 하나만 들고 온다(pivit-work PW-3272).
  if (view === 'refundAccount' && refund) {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-refund`}>
        {head}
        <RefundAccountForm
          key={`${refund.mode}:${refund.bankName ?? ''}:${refund.holder ?? ''}`}
          L={L}
          refund={refund}
          saving={!!busy.save}
          error={formError}
          onSubmit={onSubmitRefund}
          onCancel={onCancelRefund}
        />
      </BillingPage>
    );
  }

  if (view === 'none' || !deposit) {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-empty`}>
        {head}
        <Panel>
          <div style={CENTER_STYLE}>
            <span style={LABEL_STYLE}>{L.emptyTitle}</span>
            <Button variant="secondary" size="sm" onClick={onGoOverview}>{L.goOverview}</Button>
          </div>
        </Panel>
      </BillingPage>
    );
  }

  const badge = badgeFor(deposit, view, L);
  const badgeEl = <StatusBadge className="admin-pill" tone={badge.tone} data-testid={`${testId}-badge`}>{badge.text}</StatusBadge>;

  if (view === 'senderName') {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-sender-name`}>
        {head}
        <SenderNameForm
          key={deposit.senderNames.alias ?? ''}
          L={L}
          companyName={deposit.senderNames.companyName}
          initialAlias={deposit.senderNames.alias ?? ''}
          saving={!!busy.save}
          error={formError}
          onSave={onSaveSenderName}
          onCancel={onCancelSenderName}
        />
      </BillingPage>
    );
  }

  // ── 기다림 아닌 끝 상태 ────────────────────────────────────
  if (view === 'checking') {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-checking`}>
        {head}
        <Panel>
          <Stack gap="md">
            <div>{badgeEl}</div>
            <div style={TITLE_STYLE}>{L.checkingTitle}</div>
            <NoticeLines lines={[deposit.contract?.checkingBody ?? L.checkingBody, L.checkingHint]} />
            <div style={ACTIONS_STYLE}>
              <Button variant="primary" size="sm" onClick={onViewDeposit}>{L.viewDeposit}</Button>
              <Button variant="secondary" size="sm" onClick={onSupport}>{L.support}</Button>
            </div>
          </Stack>
        </Panel>
      </BillingPage>
    );
  }

  if (deposit.state === 'reviewing') {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-reviewing`}>
        {head}
        <Panel>
          <Stack gap="md">
            <div>{badgeEl}</div>
            <div style={TITLE_STYLE}>{L.reviewingTitle}</div>
            <NoticeLines lines={[L.reviewingBody]} />
            <div style={ACTIONS_STYLE}>
              {!readOnly && (
                <Button variant="primary" size="sm" onClick={onCheck} disabled={!!busy.check}>
                  {busy.check ? L.checking : L.viewDeposit}
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={onSupport}>{L.support}</Button>
            </div>
          </Stack>
        </Panel>
      </BillingPage>
    );
  }

  if (deposit.state === 'confirmed') {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-confirmed`}>
        {head}
        <Panel>
          <div style={CENTER_STYLE}>
            <span style={CONFIRMED_MARK_STYLE} aria-hidden="true"><CheckGlyph size={28} /></span>
            {badgeEl}
            <div style={TITLE_STYLE}>{L.confirmedTitle}</div>
            <NoticeLines lines={[deposit.contract?.confirmedSummary ?? L.confirmedSummary(deposit.summary), L.confirmedTax(deposit.recipientEmail)]} />
            <TaxInvoiceLines deposit={deposit} L={L} onOpenTaxInvoice={onOpenTaxInvoice} onCopyApproval={onCopyApproval} />
            <div style={{ ...ACTIONS_STYLE, justifyContent: 'center' }}>
              <Button variant="primary" size="sm" onClick={onGoOverview}>{L.goOverview}</Button>
              <Button variant="secondary" size="sm" onClick={onGoHistory}>{L.goHistory}</Button>
            </div>
          </div>
        </Panel>
      </BillingPage>
    );
  }

  if (deposit.state === 'expired') {
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-expired`}>
        {head}
        <Panel>
          <Stack gap="md">
            <div>{badgeEl}</div>
            <div style={TITLE_STYLE}>{L.expiredTitle}</div>
            <NoticeLines lines={[...(deposit.contract?.expiredLines ?? [deposit.prepay ? L.expiredBodyPrepay : L.expiredBody]), L.expiredRefundNote]} />
            <div style={ACTIONS_STYLE}>
              {deposit.contract && (
                <Button variant="primary" size="sm" onClick={onSupport} data-testid="deposit-contract-support">{L.support}</Button>
              )}
              {!readOnly && !deposit.contract && (
                <Button variant="primary" size="sm" onClick={onReissueInvoice} disabled={!!busy.reissue}
                  data-testid="deposit-reissue">
                  {busy.reissue ? L.reissuing : L.reissueInvoice}
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={onGoPlans}>{L.goPlans}</Button>
            </div>
          </Stack>
        </Panel>
      </BillingPage>
    );
  }

  if (deposit.state === 'past_due') {
    const seatAdd = deposit.kind === 'seat_add';
    return (
      <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-past-due`}>
        {head}
        <Panel>
          <Stack gap="md">
            <div>{badgeEl}</div>
            <div style={TITLE_STYLE}>
              {seatAdd ? L.pastDueTitleSeatAdd : deposit.kind === 'renewal_diff' ? L.pastDueTitleRenewalDiff : L.pastDueTitleRenewal}
            </div>
            <NoticeLines lines={[seatAdd ? L.pastDueBodySeatAdd(deposit.lockDateLabel) : L.pastDueBodyRenewal(deposit.lockDateLabel)]} />
            <div style={ACTIONS_STYLE}>
              <Button variant="primary" size="sm" onClick={onViewDeposit} data-testid="deposit-view-same">{L.viewDeposit}</Button>
              {!readOnly && <Button variant="secondary" size="sm" onClick={onPayByCard}>{L.payByCard}</Button>}
            </div>
          </Stack>
        </Panel>
      </BillingPage>
    );
  }

  // ── 입금 대기 · 일부 받음 ─────────────────────────────────
  const partial = deposit.state === 'partial';
  const renewal = deposit.kind === 'renewal';
  const seatAdd = deposit.kind === 'seat_add';
  // 연간 좌석 추가 청구서 (pivit-work PW-3506) — 요금제가 «시작»하지 않고 좌석이 «열린다»
  const annualSeats = deposit.kind === 'annual_seats';
  // 갱신 조건 변경 차액 청구서 (pivit-work PW-3850) — 요금제가 «시작»하지 않는다. 안내 줄은 구성원 추가 청구서와 같은 모양(만료 없음 · 입금 확인 뒤 세금계산서)
  const renewalDiff = deposit.kind === 'renewal_diff';
  const firstLike = !renewal && !seatAdd && !annualSeats && !renewalDiff;
  const issuedTax = (deposit.taxInvoices ?? []).find((t) => t.status === 'issued');
  const issuingTax = (deposit.taxInvoices ?? []).some((t) => t.status === 'issuing');
  const amountLabel = partial
    ? L.amountLabelPartial(deposit.receivedAmount)
    : renewal || seatAdd || renewalDiff ? L.amountLabelRenewal : L.amountLabel;
  const contract = deposit.contract ?? null;
  const notes = contract?.notes ?? (partial
    ? renewalDiff
      ? [L.notes.renewalDiffPartial, L.notes.renewalDiffDue]
      : [annualSeats ? L.notes.annualSeatsPartial(deposit.seatsAdded) : L.notes.partialStarts(deposit.planName), L.notes.partialExpires]
    : annualSeats
      ? [L.notes.autoMatch, L.notes.annualSeatsSplit, L.notes.annualSeatsOpens(deposit.seatsAdded),
        deposit.prepay ? L.notes.expiresPrepay : L.notes.annualSeatsExpires]
    : renewal
      ? [deposit.renewalSeatsNote ?? L.notes.renewalSeats, L.notes.renewalEarly, L.notes.renewalTax(deposit.recipientEmail)]
      : seatAdd
        // 갱신 뒤 넘은 좌석의 1년분 청구서(pivit-work PW-4175)는 연간이라 «카드를 등록하면 구성원이 늘 때 바로 결제»가 맞지 않다
        ? (deposit.newPeriodSeats ? [L.notes.seatAddTax] : [L.notes.seatAddTax, L.notes.seatAddCard])
      : renewalDiff
        ? [L.notes.autoMatch, L.notes.seatAddTax, L.notes.renewalDiffDue]
        : deposit.prepay
          ? [L.notes.autoMatch, L.notes.split, L.notes.starts(deposit.planName), L.notes.expiresPrepay]
          : [L.notes.autoMatch, L.notes.split, L.notes.starts(deposit.planName), L.notes.noCashReceipt, L.notes.expiresNoDebt]);

  return (
    <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId={`${testId}-awaiting`}>
      {head}
      {deposit.feedDelayed && (
        <BillingNotice tone="warn" icon={<AlertTriangleGlyph size={16} />} testId="deposit-feed-delayed"
          title={L.feedDelayedTitle} lines={[L.feedDelayedBody]} />
      )}
      {/* 이미 결제 실패인 구독(잠기는 날이 있음)에는 «갱신일에 결제 실패로 바뀝니다» 경고를 그리지 않는다 (pivit-work PW-3272) */}
      {/* 갱신 조건 변경으로 다시 낸 청구서 — 옛 금액으로 보내지 말라는 한 줄 (pivit-work PW-3850 · deposit.policy §7). 같은 화면 «갱신일에 결제 실패» 띠와 같은 주의 띠 */}
      {deposit.reissuedNote && (
        <BillingNotice tone="warn" icon={<AlertTriangleGlyph size={16} />} testId="deposit-reissued-note"
          title={deposit.reissuedNote} />
      )}
      {renewal && !partial && !deposit.lockDateLabel && (
        <BillingNotice tone="warn" icon={<AlertTriangleGlyph size={16} />} testId="deposit-renewal-warn"
          title={L.renewalWarnTitle(deposit.renewalDateLabel)} lines={[L.renewalWarnBody]} />
      )}
      {contract?.topNote?.length > 0 && (
        <BillingNotice tone="warn" icon={<AlertTriangleGlyph size={16} />} testId="deposit-contract-start" title={contract.topNote[0]} lines={contract.topNote.slice(1)} />
      )}
      <Panel>
        <Stack gap="lg">
          <div>{badgeEl}</div>
          <Stack gap="xxs">
            <span style={LABEL_STYLE}>{amountLabel}</span>
            <span style={AMOUNT_STYLE} data-testid="deposit-amount">{won(partial ? deposit.remainingAmount : deposit.total)}</span>
          </Stack>
          <div style={ACCOUNT_STYLE}>
            <Stack gap="xxs">
              <span style={LABEL_STYLE}>{L.accountHolder(deposit.account.bank, deposit.account.holder)}</span>
              <strong style={ACCOUNT_NO_STYLE} data-testid="deposit-account-no">{deposit.account.accountNo}</strong>
            </Stack>
            <Button variant="secondary" size="sm" onClick={onCopyAccount} data-testid="deposit-copy-account">{L.copyAccount}</Button>
          </div>
          <Stack gap="md">
            {partial && <Row label={L.rowInvoiceTotal} value={won(deposit.total)} />}
            {partial && deposit.receivedAtLabel && <Row label={L.rowReceivedAt} value={deposit.receivedAtLabel} />}
            <Row label={L.rowDue} value={deposit.dueLabel} testId="deposit-due" />
            <Row
              label={L.rowSenderName}
              testId="deposit-sender-names"
              value={(
                <>
                  <span>{L.senderNames(deposit.senderNames.companyName, deposit.senderNames.alias)}</span>
                  {!readOnly && (
                    <Button variant="secondary" size="sm" onClick={onChangeSenderName} data-testid="deposit-change-sender">
                      {L.changeSenderName}
                    </Button>
                  )}
                </>
              )}
            />
            {!partial && deposit.summary && <Row label={L.rowSummary} value={deposit.summary} />}
            {!partial && firstLike && deposit.kind === 'initial' && (contract?.periodLabel
              ? <Row label={L.rowPeriod} value={contract.periodLabel} testId="deposit-contract-period" />
              : <Row label={L.rowStarts} value={L.startsValue} />)}
            {!partial && renewal && deposit.periodLabel && <Row label={L.rowPeriod} value={deposit.periodLabel} />}
            {!partial && deposit.kind === 'initial' && deposit.subtotal != null && (
              <>
                <Row label={L.rowSubtotal} value={won(deposit.subtotal)} />
                <Row label={L.rowVat} value={won(deposit.vat)} />
              </>
            )}
            {!partial && firstLike && (
              <Row
                label={L.rowTaxInvoice}
                testId="deposit-tax-row"
                value={issuedTax
                  ? L.taxInvoiceSent(deposit.recipientEmail, issuedTax.issuedDateLabel)
                  : issuingTax ? L.taxInvoiceIssuing : L.taxInvoiceLater(deposit.recipientEmail)}
              />
            )}
          </Stack>
          {deposit.prepay && issuedTax && (
            <TaxInvoiceLines deposit={deposit} L={L} onOpenTaxInvoice={onOpenTaxInvoice} onCopyApproval={onCopyApproval} />
          )}
          {(!readOnly || contract) && (
            <div style={ACTIONS_STYLE}>
              {!readOnly && (
                <Button variant="primary" size="sm" onClick={onCheck} disabled={!!busy.check}
                  data-testid="deposit-check">
                  {busy.check ? L.checking : L.checkDeposit}
                </Button>
              )}
              {contract && (
                <Button variant="secondary" size="sm" onClick={onSupport} data-testid="deposit-contract-support">{L.support}</Button>
              )}
              {firstLike && !contract && (
                <Button variant="secondary" size="sm" onClick={() => setConfirmCancel(true)} data-testid="deposit-cancel-open">
                  {L.cancelWaiting}
                </Button>
              )}
              {renewal && deposit.cardPayable && (
                <Button variant="secondary" size="sm" onClick={onPayByCard} data-testid="deposit-renewal-pay-by-card">
                  {L.payByCard}
                </Button>
              )}
              {renewal && <Button variant="secondary" size="sm" onClick={onChangeMethod}>{L.changeMethod}</Button>}
              {seatAdd && <Button variant="secondary" size="sm" onClick={onRegisterCard}>{L.registerCard}</Button>}
            </div>
          )}
        </Stack>
      </Panel>
      <Panel>
        <ul style={NOTE_LIST_STYLE} data-testid="deposit-notes">
          {notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      </Panel>
      {confirmCancel && (
        <ConfirmModal
          title={L.cancelTitle}
          body={(
            <NoticeLines lines={[
              L.cancelBody,
              deposit.prepay && L.cancelBodyPrepay,
              deposit.receivedAmount > 0 && L.cancelBodyPartial(deposit.receivedAmount),
            ].filter(Boolean)} />
          )}
          confirmLabel={L.cancelWaiting}
          cancelLabel={L.close}
          danger
          busy={!!busy.cancel}
          onCancel={() => { if (!busy.cancel) setConfirmCancel(false); }}
          onConfirm={async () => {
            if (busy.cancel) return;
            const ok = (await onCancelWaiting?.()) !== false;
            if (ok) setConfirmCancel(false);
          }}
          testId="deposit-cancel-dialog"
        />
      )}
    </BillingPage>
  );
}

export { DEFAULT_LABELS as BILLING_DEPOSIT_LABELS };
