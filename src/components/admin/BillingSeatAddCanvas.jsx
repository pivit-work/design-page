import { countWord, StrongIn } from '../shared/labelText.jsx';
import { useId } from 'react';
import Checkbox from '../shared/Checkbox.jsx';
import Radio from '../shared/Radio.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Stack from '../shared/Stack.jsx';
import Spinner from '../shared/Spinner.jsx';
import Button from '../shared/Button.jsx';
import { AlertCircleGlyph, CheckGlyph, InfoGlyph } from '../shared/lineIcons.jsx';
import { Panel } from '../frames/index.js';
import { BillingNotice, BillingPage, BillingPageHead } from './kit/BillingSurface.jsx';
import { BILLING_PAGE_WIDTH } from './kit/billingPageWidth.js';
import { won, seatNum } from '../shared/money.js';

/**
 * 결제하기 «좌석 추가» 모드 (pivit-work PW-3506 · screen-billing-checkout.policy.md §2-F · spec-billing.md §2.2-B (0-1)).
 * 연간 «이용 중» 회사의 결제 권한자가 남은 달 몫을 한 번에 결제해 구매한 좌석을 늘린다.
 *
 * 디자인 근거 — 새 페이지 · 창이 아니라 결제하기 화면의 모드다. 틀 · 판 · 줄은 `BillingCheckoutCanvas` 의 것을 그대로 쓴다
 * (`BillingPage` 결제 폭 · `BillingPageHead` · `Panel` · 결제 방법 `Radio` 줄 · 동의 `Checkbox` 줄 · 공용 주 버튼 · 실패 `BillingNotice` ·
 * 성공 판 가운데 줄). 좌석 수 조절은 요금제 화면 «결제 좌석 수» 판의 −/입력/+ (`BillingPlansCanvas`)와 같다.
 * 사람과 AI 가 함께 읽는다(§2.2-B (0-3)) — 계산은 글자로, 좌석 상태는 고정 이름, 버튼 이름이 동작과 금액을 말한다.
 *
 * 숫자와 판정은 전부 서버 계산(`quote`)이다 — 화면이 금액을 셈하지 않는다.
 */
const DEFAULT_LABELS = {
  backToOverview: '구독 현황으로',
  pageTitle: '좌석 추가',
  statusLine: (q) =>
    `구매한 좌석 ${seatNum(q.purchased)} · 쓰는 중 ${seatNum(q.used)} · 빈 자리 ${
      q.pendingInvites > 0 ? `${seatNum(q.vacant)}(초대 대기 ${seatNum(q.pendingInvites)}명 포함)` : seatNum(q.vacant)
    } · 계약 끝 ${q.contractEnd}`,
  addTitle: '추가할 좌석',
  addAria: '추가할 좌석 수',
  addDecreaseAria: '좌석 한 개 줄이기',
  addIncreaseAria: '좌석 한 개 늘리기',
  seatUnit: '석',
  calcLine: (q) => {
    if (q.lastMonth) {
      const { days, monthDays, from, to } = q.lastMonth;
      const terms = q.parts.map((p) => `${seatNum(p.seats)}석 × ${won(p.unitPrice)} × ${days}일 ÷ ${monthDays}일`).join(' + ');
      return `${terms}(${from} ~ ${to}) = ${won(q.subtotal)} · 부가세 ${won(q.vat)} · 합계 ${won(q.total)}`;
    }
    const terms = q.parts.map((p) => `${seatNum(p.seats)}석 × ${won(p.unitPrice)} × ${q.months}개월`).join(' + ');
    return `${terms}(${q.startMonth}월 ~ ${q.endMonth}월) = ${won(q.subtotal)} · 부가세 ${won(q.vat)} · 합계 ${won(q.total)}`;
  },
  calcNote: (q) => `이번 달(${q.applyMonth}월)은 무료입니다. 결제가 끝나면 바로 ${seatNum(q.add)}석이 열립니다.`,
  calcNoteFirstMonth: (q) =>
    `계약 첫 달이라 이번 달(${q.applyMonth}월)부터 12개월분을 결제합니다. 결제가 끝나면 바로 ${seatNum(q.add)}석이 열립니다.`,
  // 계약 마지막 달 — 신청한 날부터 계약 끝까지 일할 (pivit-work PW-4175)
  calcNoteLastMonth: (q) =>
    `계약 마지막 달이라 오늘부터 계약 끝(${q.contractEnd})까지 ${q.lastMonth.days}일분을 일할로 결제합니다. 결제가 끝나면 바로 ${seatNum(q.add)}석이 열립니다.`,
  renewalBilledNote: (seats) =>
    `갱신 청구서(${seatNum(seats)}석)에는 이 좌석이 들어 있지 않습니다. 갱신일에 인원이 ${seatNum(seats)}명을 넘으면 넘은 좌석의 1년분 청구서를 보내 드립니다.`,
  calcUpdating: '계산하는 중…',
  payMethodsTitle: '결제 방법',
  methodCard: '카드 자동결제',
  methodCardDesc: (card) => (card ? `등록된 카드(${card.brand} •••• ${card.last4})로 지금 결제 · 1회 1,000만 원까지` : '카드를 등록하고 지금 결제 · 1회 1,000만 원까지'),
  methodCardOverLimit: '1회 1,000만 원까지 결제할 수 있습니다.',
  methodWire: '회사 통장 송금',
  methodWireDesc: (q) => `청구서를 받고 7일 안에${q?.lastMonth ? `(늦어도 계약 끝 ${q.contractEnd}까지)` : ''} 송금 · 입금이 확인된 순간 좌석이 열립니다 · 기한이 지나면 청구서만 만료`,
  wireRecommended: '권장',
  overLimitTitle: '세금계산서를 받고 회사 통장으로 송금하시길 권합니다',
  overLimitWhy: '한 번에 결제되고 전자세금계산서가 나옵니다.',
  wireNote: (email, add) => `입금이 확인되면 ${email} 주소로 전자세금계산서를 보내 드립니다. 송금하시면 보통 30분 안에 자동으로 확인되어 바로 ${seatNum(add)}석이 열립니다.`,
  termsTitle: '좌석 추가 결제 조건',
  terms1: (q) => `오늘 결제하는 금액은 ${q.startMonth}월부터 계약 끝(${q.contractEnd})까지의 몫입니다. 신청한 달은 무료입니다.`,
  terms1FirstMonth: (q) => `오늘 결제하는 금액은 ${q.startMonth}월부터 계약 끝(${q.contractEnd})까지의 몫입니다.`,
  terms1LastMonth: (q) =>
    `오늘 결제하는 금액은 오늘부터 계약 끝(${q.contractEnd})까지 ${q.lastMonth.days}일의 몫입니다. 계약 마지막 달은 일할로 계산합니다.`,
  terms2: '구매한 좌석은 계약 끝까지 줄지 않습니다. 인원이 줄면 빈 자리로 남고, 새 구성원이 추가 결제 없이 씁니다.',
  terms3: (q) => `갱신일(${q.renewOn})에 그날의 재직 · 수습 구성원 수로 다시 셉니다.`,
  terms4: '연간 약정 기간 중 해지해도 이 결제는 환불되지 않습니다(PIVIT 책임이거나 법령에 따른 해지는 예외).',
  viewRefundPolicy: '해지·환불 정책 보기',
  agreeRefund: '해지·환불 정책에 동의합니다.',
  agreeRefundStrong: '해지·환불 정책',
  agreeRefundHint: '해지·환불 정책에 동의해 주세요',
  humanNote: '결제 버튼은 결제 권한자가 직접 누릅니다. AI 가 화면을 채워도 저절로 결제하지 않습니다.',
  payCard: (add, total) => `좌석 ${seatNum(add)}개 추가 · ${won(total)} 결제`,
  payWire: (add, total) => `좌석 ${seatNum(add)}개 추가 청구서 받기 · ${won(total)}`,
  payProcessing: '결제하는 중…',
  payFailTitle: '결제되지 않아 좌석이 열리지 않았습니다',
  payFailKept: (purchased) => `구매한 좌석은 ${seatNum(purchased)} 그대로입니다. 다른 카드로 다시 결제하거나 회사 통장 송금을 골라 주세요.`,
  payRetry: '다시 결제',
  successTitle: (add, purchased) => `${seatNum(add)}석이 열렸습니다 · 구매한 좌석 ${seatNum(purchased)}`,
  successPaid: (total) => `결제 금액(부가세 포함) ${won(total)}`,
  successReceipt: '카드매출전표는 청구 내역에서 봅니다.',
  successGoOverview: '구독 현황으로',
  successInvite: '구성원 초대하기',
  loadFailTitle: '좌석 추가 계산을 불러오지 못했습니다',
  loadFailRetry: '다시 불러오기',
  // 송금에 대표자 이름이 없을 때 — 결제하기 송금 줄과 같은 말 · 같은 자리(BillingCheckoutCanvas `checkout-wire-ceo-missing`)
  wireCeoMissing: '세금계산서를 내려면 대표자 이름이 필요합니다.',
  wireCeoMissingCta: '청구 정보에서 입력',
};

const STATUS_LINE_STYLE = { fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)', color: 'var(--text-secondary)' };
const CALC_LINE_STYLE = {
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 'var(--line-height-text-sm)',
  fontWeight: 700,
  color: 'var(--text-primary)',
  fontVariantNumeric: 'tabular-nums',
};
const CALC_NOTE_STYLE = { fontSize: 'var(--font-size-text-xs)', lineHeight: 'var(--line-height-text-xs)', color: 'var(--text-secondary)' };
const SEAT_INPUT_STYLE = { width: 'calc(10ch + 60px)' /* 좌석 칸 기술 한도 10자리 + 칸 안 위아래 화살표까지 잘리지 않게 (pivit-work PW-3632) */, textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 600 };
const SEAT_UNIT_STYLE = { fontSize: 'var(--font-size-text-sm)', color: 'var(--text-secondary)', fontWeight: 600 };
const TERMS_LIST_STYLE = {
  margin: 0,
  paddingLeft: 'var(--spacing-xl)',
  fontSize: 'var(--font-size-text-xs)',
  color: 'var(--text-secondary)',
  lineHeight: 1.7,
};
const AGREE_ROW_STYLE = { display: 'flex', gap: 'var(--spacing-md)', alignItems: 'flex-start' };
const METHOD_LABEL_STYLE = {
  display: 'inline',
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
const METHOD_NOTE_STYLE = { fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)', color: 'var(--text-secondary)' };
const INLINE_LINK_STYLE = {
  background: 'none',
  border: 'none',
  color: 'var(--text-brand-secondary)',
  fontWeight: 700,
  fontSize: 'inherit',
  cursor: 'pointer',
  padding: 0,
  textDecoration: 'underline',
};
const PAY_NOTE_STYLE = { textAlign: 'center', fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)' };
const PAY_HINT_STYLE = { ...PAY_NOTE_STYLE, color: 'var(--text-warning-primary)' };
const SUCCESS_STYLE = { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 'var(--spacing-md)' };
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
const SUCCESS_TITLE_STYLE = { fontSize: 'var(--font-size-display-xs)', fontWeight: 700, color: 'var(--text-primary)' };

export default function BillingSeatAddCanvas({
  /**
   * 서버 계산 — `{ purchased, used, vacant, pendingInvites, contractEnd, renewOn, add, months, firstMonth, applyMonth,
   *   startMonth, endMonth, parts: [{ seats, unitPrice }], subtotal, vat, total, overCardLimit, savedCard, wireOpen, wireEmail }`.
   * 처음 불러오기 전이면 `null`.
   */
  quote = null,
  /** 계산을 다시 받는 중(좌석 수를 바꿈) — 계산 줄은 이전 값 그대로 두고 결제 버튼만 잠근다. */
  quoting = false,
  /** 처음 불러오기가 실패했다 — 판 대신 실패 안내 + [다시 불러오기]. */
  loadFailed = false,
  onReload,
  /** 입력칸에 보이는 좌석 수(서버 계산 전에도 바로 바뀐다). */
  add = 1,
  onAddChange,
  /** 'card' | 'wire' */
  method = 'card',
  onMethodChange,
  agree = false,
  onAgreeChange,
  /** 'idle' | 'processing' | 'fail' | 'success' */
  payState = 'idle',
  /** 실패 안내 첫 줄(카드사 응답 · 업무 거절 문구). */
  failReason = '',
  /** 성공 — `{ added, purchased, paid }`. */
  result = null,
  onPay,
  onRetryPay,
  onBack,
  onViewRefundPolicy,
  onGoOverview,
  onInviteMembers,
  /** 송금에 대표자 이름이 없을 때 [청구 정보에서 입력]. */
  onEditBillingInfo,
  /** 처음 계산을 못 받은 까닭(서버 업무 거절 문구) — 실패 안내 둘째 줄. 없으면 제목만. */
  loadFailReason = '',
  /** 지금은 좌석을 추가할 수 없는 때(갱신일이 지났고 입금 전)의 까닭 — 판 대신 안내 한 줄. 고장이 아니라 [다시 불러오기]가 없다 (pivit-work PW-4175). */
  closedReason = '',
  /**
   * 입금을 기다리는 계약 청구서가 있어 따로 추가할 수 없다 (pivit-work PW-4219) — 지금 상태 한 줄과 안내만 그린다.
   * `{ statusLine, note, supportLabel, onSupport, viewLabel, onViewDeposit }`
   */
  hold = null,
  labels: providedLabels,
}) {
  const labels = { ...DEFAULT_LABELS, ...(providedLabels || {}) };
  const agreeId = useId();
  const busy = payState === 'processing';
  const cardBlocked = quote?.overCardLimit === true;
  const wireOpen = quote?.wireOpen === true;
  // 고른 방법 — 카드가 막혔으면 송금(열렸을 때)이 골라진다(§2-F «1,000만 원 초과 — 권하는 상자» «처음 골라져 있다»).
  const picked = method === 'wire' && wireOpen ? 'wire' : cardBlocked ? (wireOpen ? 'wire' : null) : 'card';
  const noMethod = picked == null;
  const wireCeoMissing = picked === 'wire' && quote?.wireCeoMissing === true;
  const blocked = busy || quoting || !quote || noMethod || wireCeoMissing || !agree;

  const payLabel = !quote ? labels.payCard(add, 0)
    : busy ? labels.payProcessing
    : picked === 'wire' ? labels.payWire(quote.add, quote.total)
    : payState === 'fail' ? labels.payRetry
    : labels.payCard(quote.add, quote.total);

  const setAdd = (n) => {
    const v = Number.isFinite(n) ? Math.max(1, Math.min(2147483647, Math.floor(n))) : 1;
    onAddChange?.(v);
  };

  return (
    <BillingPage width={BILLING_PAGE_WIDTH.checkout} testId="billing-seat-add">
      <button type="button" onClick={onBack}
        style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: 'var(--text-secondary)',
          fontSize: 'var(--font-size-text-sm)', cursor: 'pointer', padding: 0,
          display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-xs)' }}>
       {labels.backToOverview}</button>
      <BillingPageHead title={labels.pageTitle} />

      {hold ? (
        <>
          <Panel>
            <div data-testid="billing-seat-add-status" style={STATUS_LINE_STYLE}>{hold.statusLine}</div>
          </Panel>
          <BillingNotice tone="info" icon={<InfoGlyph size={16} />} testId="billing-seat-add-hold" role="status" title={hold.note}
            actions={(
              <>
                <Button variant="secondary" size="sm" onClick={hold.onSupport}>{hold.supportLabel}</Button>
                <Button variant="secondary" size="sm" onClick={hold.onViewDeposit}>{hold.viewLabel}</Button>
              </>
            )} />
        </>
      ) : closedReason && !quote ? (
        <BillingNotice tone="info" icon={<InfoGlyph size={16} />} testId="billing-seat-add-closed" role="status" title={closedReason} />
      ) : loadFailed && !quote ? (
        <BillingNotice
          tone="bad"
          icon={<AlertCircleGlyph size={16} />}
          testId="billing-seat-add-load-fail"
          role="alert"
          title={labels.loadFailTitle}
          lines={loadFailReason ? [loadFailReason] : []}
          actions={<Button variant="secondary" size="sm" onClick={onReload}>{labels.loadFailRetry}</Button>}
        />
      ) : !quote ? (
        <Panel>
          <span className="dp-busy-inline" style={STATUS_LINE_STYLE}><Spinner size={16} />{labels.calcUpdating}</span>
        </Panel>
      ) : payState === 'success' && result ? (
        <Panel testId="billing-seat-add-success">
          <div style={SUCCESS_STYLE}>
            <span aria-hidden="true" style={SUCCESS_MARK_STYLE}><CheckGlyph size={28} /></span>
            <div style={SUCCESS_TITLE_STYLE}>{labels.successTitle(result.added, result.purchased)}</div>
            <div style={STATUS_LINE_STYLE}>
              {labels.successPaid(result.paid)}
            </div>
            <div style={STATUS_LINE_STYLE}>{labels.successReceipt}</div>
            <div style={{ display: 'flex', gap: 'var(--spacing-md)', flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button variant="primary" onClick={onGoOverview}>{labels.successGoOverview}</Button>
              {onInviteMembers && <Button variant="secondary" onClick={onInviteMembers}>{labels.successInvite}</Button>}
            </div>
          </div>
        </Panel>
      ) : (
        <>
          {/* ① 지금 상태 · 추가할 좌석 · 계산 줄 — 요금제 화면 «결제 좌석 수» 판과 같은 머리(이름 + −/입력/+) */}
          <Panel testId="billing-seat-add-calc">
            <Panel.Section
              title={labels.addTitle}
              actions={(
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
                  <Button variant="secondary" size="sm" onClick={() => setAdd(add - 1)}
                    disabled={busy || add <= 1} aria-label={labels.addDecreaseAria}>−</Button>
                  <input
                    type="number" min={1} max={2147483647} value={add}
                    className="tl-emp-input"
                    aria-label={labels.addAria}
                    data-testid="billing-seat-add-input"
                    onChange={(e) => setAdd(parseInt(e.target.value, 10))}
                    disabled={busy}
                    style={SEAT_INPUT_STYLE} />
                  <Button variant="secondary" size="sm" onClick={() => setAdd(add + 1)}
                    disabled={busy || add >= 2147483647} aria-label={labels.addIncreaseAria}>+</Button>
                  <span style={SEAT_UNIT_STYLE}>{countWord(labels.seatUnit, add)}</span>
                </div>
              )}
            >
              <Stack gap="md">
                <div data-testid="billing-seat-add-status" style={STATUS_LINE_STYLE}>{labels.statusLine(quote)}</div>
                <div data-testid="billing-seat-add-calc-line" aria-live="polite" style={CALC_LINE_STYLE}>
                  {labels.calcLine(quote)}
                </div>
                <div data-testid="billing-seat-add-calc-note" style={CALC_NOTE_STYLE}>
                  {quote.lastMonth ? labels.calcNoteLastMonth(quote)
                    : quote.firstMonth ? labels.calcNoteFirstMonth(quote) : labels.calcNote(quote)}
                </div>
                {/* 송금 갱신 청구서를 이미 받은 회사 — 그 청구서의 좌석에는 지금 더하는 좌석이 없다 (pivit-work PW-4175) */}
                {quote.renewalBilledSeats != null && (
                  <div data-testid="billing-seat-add-renewal-billed" style={{ ...CALC_NOTE_STYLE, color: 'var(--text-warning-primary)' }}>
                    {labels.renewalBilledNote(quote.renewalBilledSeats)}
                  </div>
                )}
              </Stack>
            </Panel.Section>
          </Panel>

          {/* ② 결제 방법 — 결제하기 화면 결제 방법 판과 같은 줄 */}
          <Panel testId="billing-seat-add-methods">
            <Panel.Section title={labels.payMethodsTitle}>
              <Stack gap="md" role="radiogroup" aria-label={labels.payMethodsTitle}>
                {cardBlocked && wireOpen && (
                  <BillingNotice
                    tone="info"
                    icon={<InfoGlyph size={16} />}
                    testId="billing-seat-add-recommend-wire"
                    title={labels.overLimitTitle}
                    lines={[labels.overLimitWhy]}
                  />
                )}
                <div data-testid="billing-seat-add-method-card" data-blocked={cardBlocked ? 'true' : undefined}>
                  <Radio name="seat-add-pay-method" checked={picked === 'card'} disabled={cardBlocked || busy}
                    onChange={() => onMethodChange?.('card')}
                    style={{ ...AGREE_ROW_STYLE, cursor: cardBlocked ? 'not-allowed' : 'pointer' }}
                    label={(
                      <span style={{ display: 'block', minWidth: 0 }}>
                        <span style={cardBlocked ? METHOD_LABEL_OFF_STYLE : METHOD_LABEL_STYLE}>{labels.methodCard}</span>
                        <span style={METHOD_DESC_STYLE}>{cardBlocked ? labels.methodCardOverLimit : labels.methodCardDesc(quote.savedCard)}</span>
                      </span>
                    )} />
                </div>
                {wireOpen && (
                  <div data-testid="billing-seat-add-method-wire">
                    <Radio name="seat-add-pay-method" checked={picked === 'wire'} disabled={busy}
                      onChange={() => onMethodChange?.('wire')}
                      style={{ ...AGREE_ROW_STYLE, cursor: 'pointer' }}
                      label={(
                        <span style={{ display: 'block', minWidth: 0 }}>
                          <span style={METHOD_LABEL_STYLE}>{labels.methodWire}</span>
                          {cardBlocked && (
                            <>
                              {' '}
                              {/* 줄 높이(24)를 물려받으면 딱지가 32px 로 커져 제목 위로 튀어나온다 — 딱지 제 높이로 가운데 맞춤 */}
                              <span style={{ display: 'inline-flex', verticalAlign: 'middle', lineHeight: 1 }}>
                                <StatusBadge tone="success" className="admin-pill">{labels.wireRecommended}</StatusBadge>
                              </span>
                            </>
                          )}
                          <span style={METHOD_DESC_STYLE}>{labels.methodWireDesc(quote)}</span>
                        </span>
                      )} />
                  </div>
                )}
              </Stack>
            </Panel.Section>
            {picked === 'wire' && (quote.wireEmail || wireCeoMissing) && (
              <Panel.Section testId="billing-seat-add-wire-notice">
                <Stack gap="sm">
                  {quote.wireEmail && <div style={METHOD_NOTE_STYLE}>{labels.wireNote(quote.wireEmail, quote.add)}</div>}
                  {wireCeoMissing && (
                    <div style={{ ...METHOD_NOTE_STYLE, color: 'var(--text-error-primary)' }} role="alert"
                      data-testid="billing-seat-add-wire-ceo-missing">
                      {labels.wireCeoMissing}{' '}
                      <button type="button" onClick={onEditBillingInfo} style={INLINE_LINK_STYLE}>
                        {labels.wireCeoMissingCta}
                      </button>
                    </div>
                  )}
                </Stack>
              </Panel.Section>
            )}
          </Panel>

          {/* ③ 좌석 추가 결제 조건 + 해지·환불 동의 — 결제하기 요약 블록과 같은 점 목록 · 동의 줄 */}
          <Panel testId="billing-seat-add-terms">
            <Panel.Section title={labels.termsTitle}>
              <Stack gap="lg">
                <ul data-testid="billing-seat-add-terms-list" style={TERMS_LIST_STYLE}>
                  <li>{quote.lastMonth ? labels.terms1LastMonth(quote) : quote.firstMonth ? labels.terms1FirstMonth(quote) : labels.terms1(quote)}</li>
                  <li>{labels.terms2}</li>
                  <li>{labels.terms3(quote)}</li>
                  <li>
                    {labels.terms4}{' '}
                    <button type="button" onClick={onViewRefundPolicy} style={INLINE_LINK_STYLE}
                      data-testid="billing-seat-add-view-refund">
                      {labels.viewRefundPolicy}
                    </button>
                  </li>
                </ul>
                <div style={AGREE_ROW_STYLE}>
                  <Checkbox id={agreeId} checked={agree} disabled={busy}
                    data-testid="billing-seat-add-agree"
                    onChange={(e) => onAgreeChange?.(e.target.checked)}
                    style={{ marginTop: 'var(--spacing-xxs)' }} />
                  <label htmlFor={agreeId} style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6, cursor: 'pointer' }}>
                    <StrongIn text={labels.agreeRefund} strong={labels.agreeRefundStrong} />
                  </label>
                </div>
              </Stack>
            </Panel.Section>
          </Panel>

          {payState === 'fail' && (
            <BillingNotice
              tone="bad"
              icon={<AlertCircleGlyph size={16} />}
              testId="billing-seat-add-fail"
              role="alert"
              title={labels.payFailTitle}
              lines={[failReason, labels.payFailKept(quote.purchased)].filter(Boolean)}
              actions={onRetryPay ? (
                <Button variant="secondary" size="sm" onClick={onRetryPay}>{labels.payRetry}</Button>
              ) : undefined}
            />
          )}

          <Stack gap="md">
            <Button variant="primary" onClick={() => { if (!blocked) onPay?.(); }} disabled={blocked}
              aria-busy={busy || undefined}
              data-testid="billing-seat-add-pay" style={{ width: '100%' }}>
              {busy ? <span className="dp-busy-inline"><Spinner size={16} />{payLabel}</span> : payLabel}
            </Button>
            {/* 동의만 남았을 때만 «동의해 주세요»(주황 · 따로 한 줄) — 다른 까닭으로 버튼이 꺼졌으면 풀어도 못 누르니 숨긴다
                (BillingCheckoutCanvas PAY_HINT_STYLE · pivit-work PW-3259 와 같은 규칙) */}
            {!agree && payState === 'idle' && quote && !quoting && !noMethod && !wireCeoMissing && (
              <div data-testid="billing-seat-add-agree-hint" style={PAY_HINT_STYLE}>{labels.agreeRefundHint}</div>
            )}
            <div data-testid="billing-seat-add-pay-note" style={PAY_NOTE_STYLE}>
              {labels.humanNote}
            </div>
          </Stack>
        </>
      )}
    </BillingPage>
  );
}
