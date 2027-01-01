import Checkbox from '../shared/Checkbox.jsx';
import EvalHintTip from './EvalHintTip.jsx';

const ROLES = [
  { key: 'ceo', label: 'peerOffRoleCeo' },
  { key: 'org_head', label: 'peerOffRoleOrgHead' },
];

/**
 * pivit-work PW-4482 · HR 정책 §5.1-E — 사이클 마법사 1단계 «동료 리뷰를 받지 않는 사람».
 * 제목 · 체크 줄은 바로 위 «동료 리뷰어 지정 방식»과 같은 모양이다 — 그 묶음이 상자 줄이면 `boxed`.
 * 누가 드는지는 서버가 오픈 때 정한다.
 */
export default function EvalPeerOffRoles({ value, onChange, noCeo = false, disabled = false, boxed = false, labels: L }) {
  const toggle = (key) =>
    onChange(ROLES.map((r) => r.key).filter((k) => (k === key) !== value.includes(k)));
  const hint = <EvalHintTip text={L.peerOffRolesHint} testId="evc-wiz-peer-off-hint" />;
  const showNoCeo = noCeo && value.includes('ceo');

  if (boxed) {
    return (
      <div className="evc-wiz-field">
        <span className="evc-field-label">
          {L.peerOffRolesLabel}
          {hint}
        </span>
        <div className="evc-mode-list" data-testid="evc-wiz-peer-off">
          {ROLES.map((r) => {
            const on = value.includes(r.key);
            return (
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                key={r.key}
                className={`evc-mode-item${on ? ' is-on' : ''}`}
                disabled={disabled}
                onClick={() => toggle(r.key)}
                data-testid={`evc-wiz-peer-off-${r.key}`}
              >
                <span className={`evc-member-check${on ? ' is-on' : ''}`} />
                <span className="evc-mode-name">{L[r.label]}</span>
              </button>
            );
          })}
        </div>
        {showNoCeo && (
          <p className="evc-field-note" data-testid="evc-wiz-peer-off-no-ceo">{L.peerOffNoCeo}</p>
        )}
      </div>
    );
  }

  return (
    <>
      <p className="evc-s1-sub-title">
        <strong>{L.peerOffRolesLabel}</strong>
        {hint}
      </p>
      <div className="evc-s1-set" data-testid="evc-wiz-peer-off">
        {ROLES.map((r) => (
          <Checkbox
            key={r.key}
            className="dp-check evc-s1-set-row"
            inputClassName="dp-check-input"
            checked={value.includes(r.key)}
            disabled={disabled}
            onChange={() => toggle(r.key)}
            data-testid={`evc-wiz-peer-off-${r.key}`}
            label={
              <span className="evc-s1-two">
                <span className="evc-s1-two-name">{L[r.label]}</span>
                {r.key === 'ceo' && showNoCeo && (
                  <span className="evc-s1-two-desc" data-testid="evc-wiz-peer-off-no-ceo">{L.peerOffNoCeo}</span>
                )}
              </span>
            }
          />
        ))}
      </div>
    </>
  );
}
