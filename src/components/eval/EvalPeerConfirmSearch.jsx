import { useMemo, useState } from 'react';
import SearchSelect from '../shared/SearchSelect.jsx';
import RetiringTag from './RetiringTag.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { matchesName, SEARCH_MIN, SEARCH_MAX } from './evalPeerConfirmModel.js';

/** §6.3 리더 직접 추가 — 조직 드롭다운 + 이름 키워드(AND). 「추가」나 Enter 로 넣는다. */
export default function EvalPeerConfirmSearch({ addable, L, onPick }) {
  const [dept, setDept] = useState('');
  const [q, setQ] = useState('');
  const depts = useMemo(
    () => [...new Set(addable.map((c) => c.department).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [addable],
  );
  const ready = q.trim().length >= SEARCH_MIN;
  const results = ready
    ? addable.filter((c) => (!dept || c.department === dept) && matchesName(c, q)).slice(0, SEARCH_MAX)
    : [];
  const pick = (c) => {
    onPick(c.id);
    setQ('');
  };
  return (
    <div className="evp-search" data-testid="evp-search">
      <div className="evp-search-row">
        {/* [PW-1879] 조직이 수백 개인 회사도 이름 일부로 찾는다 — 칸 모양은 전과 같은 `evc-input`. */}
        <SearchSelect
          className="evc-input evp-search-dept"
          value={dept}
          onChange={setDept}
          options={[{ value: '', label: L.searchDeptAll, keep: true }, ...depts.map((d) => ({ value: d, label: d }))]}
          aria-label={L.searchDeptAll}
          searchPlaceholder={L.searchDeptPlaceholder}
          noResultLabel={L.searchDeptEmpty}
          data-testid="evp-search-dept"
        />
        <input
          className="evc-input evp-search-input"
          value={q}
          placeholder={L.searchPlaceholder}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (isEnterKey(e) && results.length > 0) {
              e.preventDefault();
              pick(results[0]);
            }
          }}
          data-testid="evp-search-input"
        />
      </div>
      {!ready ? (
        <p className="evc-empty-sub" data-testid="evp-search-hint">{L.searchHint}</p>
      ) : results.length === 0 ? (
        <p className="evc-empty-sub" data-testid="evp-search-empty">{L.searchEmpty}</p>
      ) : (
        <div className="evp-search-results">
          {results.map((c) => (
            <div className="evp-search-result" key={c.id} data-testid="evp-search-result">
              <span className="evp-nominee-name">{c.name}</span>
              {(c.department || c.job) && (
                <span className="evp-nominee-job">{[c.department, c.job].filter(Boolean).join(' · ')}</span>
              )}
              {/* PW-2029 — 동료 리뷰 마감 전에 떠나는 사람은 앱이 후보에서 뺐다. 남은 사람에 «퇴사 예정 D-N». */}
              <RetiringTag label={c.retiringLabel} testId={`evp-search-retiring-${c.id}`} />
              <button type="button" className="evc-btn is-ghost" onClick={() => pick(c)} data-testid="evp-search-add">
                {L.searchAdd}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
