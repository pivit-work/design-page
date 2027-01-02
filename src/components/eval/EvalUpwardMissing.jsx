import { useEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import { AlertIcon } from './evalIcons.jsx';

/** 이름은 앞 10명까지 적고 나머지는 «외 N명» (HR 정책 §5.1-F). */
const NAME_FOLD = 10;

const fill = (template, vars) =>
  String(template ?? '').replace(/\{\{(\w+)\}\}/g, (_, key) => String(vars[key] ?? ''));

/**
 * 상향 리뷰 대상이 없는 구성원 — `load(target)` 이 `{ id, name }[]` 를 준다. `askKey` 가 바뀌면 다시 센다.
 * 세는 중이면 `null`, 못 셌으면 `{ failed: true }`, 셌으면 `{ members }`.
 */
function useUpwardMissing(load, target, askKey) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState(null);
  const ask = `${attempt}|${askKey}`;
  const latest = useRef(null);
  useEffect(() => {
    latest.current = () => load(target);
  });
  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => latest.current())
      .then((members) => {
        if (alive) setAnswer(Array.isArray(members) ? { ask, members } : { ask, failed: true });
      })
      .catch(() => alive && setAnswer({ ask, failed: true }));
    return () => {
      alive = false;
    };
  }, [ask]);
  return { answer: answer?.ask === ask ? answer : null, retry: () => setAttempt((n) => n + 1) };
}

const namesOf = (members) => members.map((m) => m.name).join(', ');

/**
 * 위자드 6단계 줄 (pivit-work PW-4419 · HR 정책 §5.1-F) — 안내이지 차단이 아니다. 0명이거나 세는 중이면 줄이 없고,
 * 못 셌으면 0명으로 보이지 않게 못 셌다고 적는다.
 */
export function EvalUpwardMissingLine({ labels: L, load, memberIds, excludedMemberIds, onGoToTargets }) {
  const [open, setOpen] = useState(false);
  const { answer, retry } = useUpwardMissing(
    load,
    { memberIds, excludedMemberIds },
    `${memberIds.join(',')}|${excludedMemberIds.join(',')}`,
  );
  if (!answer) return null;
  if (answer.failed) {
    return (
      <div className="evc-wiz-soft-warn" role="status" data-testid="evc-wiz-summary-upward-missing-error">
        {L.upwardMissingFailed} ·{' '}
        <Button className="evc-link-btn evc-retry-link" onClick={retry} data-testid="evc-wiz-summary-upward-missing-retry">
          {L.upwardMissingRetry}
        </Button>
      </div>
    );
  }
  const { members } = answer;
  if (members.length === 0) return null;
  const rest = members.length - NAME_FOLD;
  return (
    <div className="evc-wiz-soft-warn evc-wiz-small-team evc-wiz-upward-missing" data-testid="evc-wiz-summary-upward-missing">
      <AlertIcon size={16} />
      <span className="evc-wiz-small-team-text">
        <strong>{fill(L.upwardMissingTitle, { count: members.length })}</strong>:{' '}
        <span data-testid="evc-wiz-summary-upward-missing-names">
          {namesOf(open ? members : members.slice(0, NAME_FOLD))}
        </span>
        {rest > 0 && (
          <>
            {' '}
            <Button
              className="evc-link-btn evc-wiz-names-more"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              data-testid="evc-wiz-summary-upward-missing-more"
            >
              {open ? L.namesLess : fill(L.namesMore, { count: rest })}
            </Button>
          </>
        )}
        . {L.upwardMissingWhy}
      </span>
      <Button
        className="evc-link-btn evc-summary-go"
        onClick={onGoToTargets}
        data-testid="evc-wiz-summary-upward-missing-go"
      >
        {L.upwardMissingGo}
      </Button>
    </div>
  );
}

/** 오픈 확인 창 «오픈하면 일어나는 일» 안의 한 줄 — 버튼이 없고, 못 세도 오픈을 막지 않는다. */
export function EvalUpwardMissingItem({ labels: L, load, target }) {
  const { answer } = useUpwardMissing(load, target, '');
  if (!answer) return null;
  if (answer.failed) return <li data-testid="evc-open-impact-upward-error">{L.upwardMissingFailed}</li>;
  const { members } = answer;
  if (members.length === 0) return null;
  const rest = members.length - NAME_FOLD;
  return (
    <li data-testid="evc-open-impact-upward">
      <strong className="evc-open-confirm-num">{fill(L.upwardMissingTitle, { count: members.length })}</strong>:{' '}
      {namesOf(members.slice(0, NAME_FOLD))}
      {rest > 0 && ` ${fill(L.namesMore, { count: rest })}`} {L.openImpactUpwardWhy}
    </li>
  );
}
