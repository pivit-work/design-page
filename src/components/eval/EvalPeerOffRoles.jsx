import Checkbox from '../shared/Checkbox.jsx';
import EvalHintTip from './EvalHintTip.jsx';

const ROLES = [
  { key: 'ceo', label: 'peerOffRoleCeo' },
  { key: 'org_head', label: 'peerOffRoleOrgHead' },
];

/**
 * pivit-work PW-4482 · HR 정책 §5.1-E — 사이클 마법사 1단계 «동료 리뷰를 받지 않는 사람».
 * 제목 · 체크 줄은 바로 위 «동료 리뷰어 지정 방식»과 같은 모양이다. 누가 드는지는 서버가 오픈 때 정한다.
 */
export default function EvalPeerOffRoles({ value, onChange, noCeo = false, disabled = false, labels: L }) {
  return (
    <>
      <p className="evc-s1-sub-title">
        <strong>{L.peerOffRolesLabel}</strong>
        <EvalHintTip text={L.peerOffRolesHint} testId="evc-wiz-peer-off-hint" />
      </p>
      <div className="evc-s1-set" data-testid="evc-wiz-peer-off">
        {ROLES.map((r) => (
          <Checkbox
            key={r.key}
            className="dp-check evc-s1-set-row"
            inputClassName="dp-check-input"
            checked={value.includes(r.key)}
            disabled={disabled}
            onChange={() =>
              onChange(ROLES.map((x) => x.key).filter((k) => (k === r.key) !== value.includes(k)))
            }
            data-testid={`evc-wiz-peer-off-${r.key}`}
            label={
              <span className="evc-s1-two">
                <span className="evc-s1-two-name">{L[r.label]}</span>
                {r.key === 'ceo' && noCeo && value.includes('ceo') && (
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
