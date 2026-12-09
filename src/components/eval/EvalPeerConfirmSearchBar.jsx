import { useMemo, useState } from 'react';
import SearchSelect from '../shared/SearchSelect.jsx';
import { SearchGlyph } from '../shared/lineIcons.jsx';

/**
 * EvalPeerConfirmSearchBar — 동료 리뷰어 확정 panel 의 맨 위 «동료 검색» 줄 (시안 design-agent screens/eval/peer-confirm.html).
 * 라벨 · 조직 드롭다운(기본 «전체») · 이름 검색 입력(돋보기) · 입력이 있으면 [초기화] · 오른쪽 «조직+이름 AND 검색».
 *
 * 시안·기획(PLAN peer-confirm 충돌 줄)이 입력 줄만 그리고 결과 영역은 정하지 않았다 — 고른 사람을 어느 피평가자에게
 * 넣을지 문서에 없다. 그래서 입력만 받고, 값이 바뀌면 선택 콜백 `onSearch({ dept, query })` 로 알린다.
 * 라벨 `searchBarLabel` 이 비면 줄을 그리지 않는다(종전 화면 그대로).
 *
 * Props: candidates(조직 목록을 뽑는 후보 [{ department }]) · L(라벨) · onSearch?(선택)
 */
export default function EvalPeerConfirmSearchBar({ candidates = [], L, onSearch }) {
  const [dept, setDept] = useState('');
  const [q, setQ] = useState('');
  const depts = useMemo(
    () => [...new Set(candidates.map((c) => c.department).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [candidates],
  );
  if (!L.searchBarLabel) return null;
  const change = (next) => {
    const v = { dept, query: q, ...next };
    setDept(v.dept);
    setQ(v.query);
    onSearch?.(v);
  };
  return (
    <div className="evp-searchbar" data-testid="evp-searchbar">
      <span className="evp-searchbar-label">{L.searchBarLabel}</span>
      <SearchSelect
        className="evc-input evp-searchbar-dept"
        value={dept}
        onChange={(d) => change({ dept: d })}
        options={[{ value: '', label: L.searchBarDeptAll || L.searchDeptAll, keep: true }, ...depts.map((d) => ({ value: d, label: d }))]}
        aria-label={L.searchBarLabel}
        searchPlaceholder={L.searchDeptPlaceholder}
        noResultLabel={L.searchDeptEmpty}
        data-testid="evp-searchbar-dept"
      />
      <span className="evp-searchbar-field">
        <SearchGlyph size={16} aria-hidden="true" />
        <input
          className="evp-searchbar-input"
          value={q}
          placeholder={L.searchBarPlaceholder}
          aria-label={L.searchBarPlaceholder || L.searchBarLabel}
          onChange={(e) => change({ query: e.target.value })}
          data-testid="evp-searchbar-input"
        />
      </span>
      {q && L.searchBarReset && (
        <button type="button" className="evpa-add-open" onClick={() => change({ query: '' })} data-testid="evp-searchbar-reset">
          {L.searchBarReset}
        </button>
      )}
      {L.searchBarHint && <span className="evts-role">{L.searchBarHint}</span>}
    </div>
  );
}
