import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';

/**
 * 녹음 동의 전인 사람의 1on1 화면 — 준비 내용 · 대시보드 대신 보인다 (pivit-work PW-4300 · 1on1 policy §11.3.10).
 *
 * 디자이너 원본이 없어 같은 화면(1on1 준비)의 디자이너 모양을 조합했다(design-review):
 * 틀은 준비 화면 카드와 720 본문(`ono-start-view-card`·`ono-start-view-body`), 제목은 「준비도」 굵은 제목(`ono-start-section-title is-strong`),
 * 네 줄은 역량 줄(`ono-start-cap-row`·`-label`), 버튼은 공용 `Button`.
 * 🔴 잘못한 것처럼 보이지 않게 빨강 · 경고 표시를 쓰지 않는다. 문구는 전부 호스트가 준다.
 *
 * @param {object}   props
 * @param {{title: string, who: string, when?: string, note: string}|null} [props.booking] 잡힌 1on1 (팀원 화면)
 * @param {string}   props.title
 * @param {string}   props.description
 * @param {{label: string, value: string}[]} props.facts 목적 · 항목 · 보유 기간 · 동의하지 않으면
 * @param {string}   props.agreeLabel
 * @param {Function} props.onAgree
 * @param {boolean}  [props.busy]
 * @param {boolean}  [props.agreeDisabled] 대신 로그인한 동안
 * @param {string}   [props.agreeDisabledNote]
 * @param {string}   props.pastLabel
 * @param {Function} props.onPast
 * @param {string}   [props.error] 저장 실패 문구
 */
export default function RecordingConsentGate({
  booking = null,
  title,
  description,
  facts,
  agreeLabel,
  onAgree,
  busy = false,
  agreeDisabled = false,
  agreeDisabledNote,
  pastLabel,
  onPast,
  error,
}) {
  return (
    <section className="ono-start-view" aria-label={title} data-testid="ono-recording-consent-gate">
      <div className="ono-start-view-card">
        <div className="ono-start-view-body ono-rec-consent-gate">
          {booking && (
            <div className="ono-rec-consent-booking" data-testid="ono-recording-consent-booking">
              <Stack gap="xs">
                <p className="ono-rec-consent-booking-title">{booking.title}</p>
                <p className="ono-rec-consent-text">{[booking.who, booking.when].filter(Boolean).join(' · ')}</p>
                <p className="ono-rec-consent-text">{booking.note}</p>
              </Stack>
            </div>
          )}
          <Stack gap="xl">
            <Stack gap="md">
              <h2 className="ono-start-section-title is-strong ono-rec-consent-title">{title}</h2>
              <p className="ono-rec-consent-text">{description}</p>
            </Stack>
            <dl className="ono-rec-consent-facts" data-testid="ono-recording-consent-facts">
              {facts.map((row) => (
                <div key={row.label} className="ono-start-cap-row ono-rec-consent-fact">
                  <dt className="ono-start-cap-label">{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </Stack>
          <Stack gap="md">
            <div className="ono-rec-consent-actions">
              <Button variant="primary" pending={busy} disabled={agreeDisabled} onClick={onAgree} data-testid="ono-recording-consent-agree">
                {agreeLabel}
              </Button>
              <Button variant="secondary" onClick={onPast} data-testid="ono-recording-consent-past">
                {pastLabel}
              </Button>
            </div>
            {agreeDisabled && agreeDisabledNote && <p className="ono-rec-consent-text">{agreeDisabledNote}</p>}
            {error && <p className="mtg-mic-error" role="alert" data-testid="ono-recording-consent-error">{error}</p>}
          </Stack>
        </div>
      </div>
    </section>
  );
}
