import { Fragment } from 'react';

const DIGIT_RUN = /(\d+(?:-\d+)+)/;
/** 이전 값과 새 값을 합쳐 이 글자 수를 넘으면 두 줄 — 400 폭 확인 창에서 한 줄에 들어가는 길이다. */
const ONE_LINE_MAX = 16;

/** 날짜처럼 «-»로 이은 숫자는 줄 끝에서 «2026-07- / 01»로 꺾이지 않게 묶는다. */
function keepDigits(text) {
  return String(text).split(DIGIT_RUN).map((part, i) =>
    i % 2 === 1 ? <span key={i} className="dp-change-list__digits">{part}</span> : <Fragment key={i}>{part}</Fragment>,
  );
}

/**
 * 바뀐 값 목록 — 저장 전 확인 창에서 «무엇이 어떤 값에서 어떤 값으로» 바뀌는지 보여 준다 (커트 확정 2026-12-22 · pivit-work PW-3905).
 *
 *   <ChangeList items={[
 *     { label: '기간', from: '2026-07-01 ~ 2026-09-30', to: '2026-07-01 ~ 2026-10-15' },
 *     { label: '진행률', from: '45%', to: '60%' },
 *     { label: '예상 건수', note: '고객 제안서', from: '3건', to: '5건' },
 *     { label: '설명', to: '변경' },
 *   ]} />
 *
 * 왼쪽 항목 이름 · 오른쪽 값, 새 값만 굵게. 짧으면 한 줄, 길면 이전 값 아랫줄에 새 값 — 길이로 부품이 정한다.
 * «기간: A → B» 를 한 문장으로 만들어 `ReadonlyBox` 에 넣지 않는다: 줄 중간에서 꺾이고 새 값이 안 보인다.
 * 확인 창(ConfirmModal) 안에 두면 창이 제목과 16 띄우고 폭 전체를 준다(app-overlays.css).
 * 모양은 회색 칸(.dp-readonly-box) + 회의록 이름표·값 굵기(.mtg-record-meta-label · -value). 스타일은 shared-text.css.
 *
 * @param {{ items: { label: string, from?: string, to: string, note?: string }[], className?: string }} props
 */
export default function ChangeList({ items, className = '', ...rest }) {
  return (
    <dl className={['dp-change-list', className].filter(Boolean).join(' ')} {...rest}>
      {items.map(({ label, from, to, note }, i) => {
        const stacked = from != null && from.length + to.length > ONE_LINE_MAX;
        const next = <span className="dp-change-list__to">{keepDigits(to)}</span>;
        const arrow = <span className="dp-change-list__arrow">→</span>;
        return (
          <div key={i} className="dp-change-list__row">
            <dt className="dp-change-list__label">{label}</dt>
            <dd className="dp-change-list__value">
              {note && <span className="dp-change-list__line">{note}</span>}
              {stacked && <span className="dp-change-list__line">{keepDigits(from)}</span>}
              <span className="dp-change-list__line">
                {from != null && !stacked && <>{keepDigits(from)} </>}
                {from != null && <>{arrow} </>}
                {next}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
