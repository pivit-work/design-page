import { useState } from 'react';
import Button from '../shared/Button.jsx';
import EvalHintTip from './EvalHintTip.jsx';
import { AlertIcon } from './evalIcons.jsx';
import { fill } from './evalPeerConfirmModel.js';

const NAME_FOLD = 5;

/**
 * 6단계 요약의 «이 대상자들은 동료 리뷰를 받지 않습니다» 한 줄 — 팀이 3명 미만(PW-1945)과
 * 사이클 설정(PW-4482)이 같은 모양을 쓴다. 수십 명이면 앞 5명 + «외 N명», 누르면 전부 (PW-2683).
 */
export default function EvalPeerOffSummary({ title, sub, members, labels: L, testId }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="evc-wiz-soft-warn evc-wiz-small-team" data-testid={testId}>
      <AlertIcon size={16} />
      <span className="evc-wiz-small-team-text">
        <strong>{fill(title, { count: members.length })}</strong>
        {sub ? <EvalHintTip text={sub} testId={`${testId}-sub`} /> : ':'}{' '}
        <span data-testid={`${testId}-names`}>
          {(open ? members : members.slice(0, NAME_FOLD)).map((c) => c.name).join(', ')}
        </span>
        {members.length > NAME_FOLD && (
          <>
            {' '}
            <Button
              className="evc-link-btn evc-wiz-names-more"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              data-testid={`${testId}-more`}
            >
              {open
                ? (L.namesLess ?? '접기')
                : fill(L.namesMore ?? '외 {{count}}명', { count: members.length - NAME_FOLD })}
            </Button>
          </>
        )}
      </span>
    </div>
  );
}
