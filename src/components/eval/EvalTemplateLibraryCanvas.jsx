import { useMemo, useState } from 'react';
import RosterTable from '../shared/RosterTable.jsx';
import Button from '../shared/Button.jsx';
import Select from '../shared/Select.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { MoreGlyph, PlusGlyph } from '../shared/lineIcons.jsx';

/**
 * EvalTemplateLibraryCanvas — 어드민 「템플릿 보관함」 (hr 정책 §11 · 구 «평가 템플릿», PW-1970).
 *
 * 원본: design-agent `screens/eval/template-library.html` 기본 상태 — 패널 하나에 머리 → 유형별 기본 템플릿 띠 →
 * 걸러 보기 한 줄(검색 · 유형 · 버전 · 정렬 · 보관함 보기) → 전폭 표. PLAN §3-E `template-library.html`.
 * 미리보기 드로어 · 빌더 · 복제 · 삭제 창은 아직 옮기지 않았다 — 버튼은 콜백만 부른다.
 *
 * 순수 컴포넌트: 목록·기본 템플릿 값은 props 로만 받는다. 검색어 · 유형 · 보관함 보기는 화면 안 상태다.
 *
 * @param {Array}    props.templates  [{ id, name, isDefault?, version?, author, updatedAt, type, typeLabel, preset,
 *                                     composition, compositionSub?, usage|null, lastUsed|null, archived? }]
 * @param {Array}    props.defaults   [{ type, typeLabel, name, state: 'default'|'assignable' }] — 유형별 기본 템플릿 띠
 * @param {number}   [props.archivedCount] 보관한 템플릿 수(머리 줄 «보관 N개»)
 * @param {Function} [props.onCreate]     [새 템플릿]
 * @param {Function} [props.onPreview]    (id) => void
 * @param {Function} [props.onEdit]       (id) => void
 * @param {Function} [props.onDuplicate]  (id) => void
 * @param {Function} [props.onMore]       (id) => void — 줄 끝 «더 보기»(보관 · 삭제 메뉴)
 * @param {Function} [props.onSetDefault] (type) => void — 띠의 [기본으로 지정]
 * @param {object}   [props.labels]
 */
const DEFAULT_LABELS = {
  title: '템플릿 보관함',
  metaCount: '조직에 저장된 평가지',
  metaUnit: '개',
  metaArchived: '보관 {n}개',
  metaTail: '어느 평가 사이클에서든 불러올 수 있습니다',
  createBtn: '새 템플릿',
  defaultMark: '기본',
  setDefault: '기본으로 지정',
  searchPh: '템플릿 이름 검색',
  typeAll: '전체',
  versionAll: '버전 · 모든 버전',
  versionLatest: '버전 · 최신 버전만',
  sortRecent: '정렬 · 최근 사용순',
  sortName: '정렬 · 이름순',
  sortUpdated: '정렬 · 최근 수정순',
  shownCount: '{n}개 표시 중',
  showArchived: '보관함 보기',
  colTemplate: '템플릿',
  colType: '유형 · 버전',
  colShape: '구성',
  colUse: '사용',
  authorLine: '{author} · 수정 {date}',
  neverUsed: '아직 사용된 적 없음',
  preview: '미리보기',
  edit: '편집',
  duplicate: '복제',
  more: '더 보기',
  empty: '조건에 맞는 템플릿이 없습니다',
};

const fill = (text, vars) => Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), text);

export default function EvalTemplateLibraryCanvas({
  templates = [],
  defaults = [],
  archivedCount = 0,
  onCreate,
  onPreview,
  onEdit,
  onDuplicate,
  onMore,
  onSetDefault,
  labels,
}) {
  const L = useMemo(() => ({ ...DEFAULT_LABELS, ...(labels || {}) }), [labels]);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [version, setVersion] = useState('all');
  const [sort, setSort] = useState('recent');
  const [archivedOnly, setArchivedOnly] = useState(false);

  const typeItems = [
    { value: 'all', label: L.typeAll },
    ...defaults.map((d) => ({ value: d.type, label: d.typeLabel })),
  ];
  const activeCount = templates.filter((t) => !t.archived).length;
  const q = query.trim().toLowerCase();
  const shown = templates
    .filter((t) => (archivedOnly ? t.archived : !t.archived))
    .filter((t) => type === 'all' || t.type === type)
    .filter((t) => !q || String(t.name ?? '').toLowerCase().includes(q));
  // 정렬 «최근 사용순»은 받은 순서(서버가 정한 순서) 그대로다. 이름·수정일만 화면에서 다시 줄 세운다.
  const sorted =
    sort === 'name'
      ? [...shown].sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'))
      : sort === 'updated'
        ? [...shown].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        : shown;

  return (
    <div className="evc-root" data-testid="evtl-root">
      <section className="evx-panel" data-testid="evtl-panel">
        <div className="evx-panel-head">
          <h2 className="evx-panel-title">{L.title}</h2>
          <span className="evx-panel-meta">
            {L.metaCount} <strong className="evtl-count">{activeCount}{L.metaUnit}</strong>
            {archivedCount > 0 && <> · {fill(L.metaArchived, { n: archivedCount })}</>} · {L.metaTail}
          </span>
          {onCreate && (
            <span className="evx-panel-tools">
              {/* 원본은 화면 머리 오른쪽(eval-nav 행동 칸) — 셸 머리에 손이 닿지 않아 패널 머리에 둔다 */}
              <Button variant="primary" size="sm" onClick={() => onCreate()} data-testid="evtl-create">
                <PlusGlyph size={16} />
                {L.createBtn}
              </Button>
            </span>
          )}
        </div>

        {/* 유형별 기본 템플릿 — 칸 사이 세로선 띠(키트 .stat-strip) */}
        {defaults.length > 0 && !archivedOnly && (
          <div className="evtl-strip" data-testid="evtl-defaults">
            {defaults.map((d) => (
              <div className="evtl-strip-item" key={d.type}>
                <span className="evtl-strip-label">
                  {d.typeLabel}{' '}
                  {d.state === 'assignable' ? (
                    <Button className="evtl-link" onClick={() => onSetDefault?.(d.type)} data-testid={`evtl-set-default-${d.type}`}>
                      {L.setDefault}
                    </Button>
                  ) : (
                    <span className="evtl-default">{L.defaultMark}</span>
                  )}
                </span>
                <span className="evtl-strip-value">{d.name}</span>
              </div>
            ))}
          </div>
        )}

        <div className="evtl-toolbar">
          <SearchInput
            className="dp-search evtl-search"
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={L.searchPh}
            aria-label={L.searchPh}
            data-testid="evtl-search"
          />
          <SegmentedControl items={typeItems} value={type} onChange={setType} ariaLabel={L.colType} />
          <Select
            className="dp-input dp-select evtl-chip"
            size="sm"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            options={[
              { value: 'all', label: L.versionAll },
              { value: 'latest', label: L.versionLatest },
            ]}
            data-testid="evtl-version"
          />
          <Select
            className="dp-input dp-select evtl-chip"
            size="sm"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={[
              { value: 'recent', label: L.sortRecent },
              { value: 'updated', label: L.sortUpdated },
              { value: 'name', label: L.sortName },
            ]}
            data-testid="evtl-sort"
          />
          <span className="evtl-toolbar-end">
            <span className="evtl-shown">{fill(L.shownCount, { n: sorted.length })}</span>
            <Checkbox
              checked={archivedOnly}
              onChange={(e) => setArchivedOnly(e.target.checked)}
              label={L.showArchived}
              data-testid="evtl-show-archived"
            />
          </span>
        </div>

        <RosterTable
          fixed
          nowrap
          className="evx-table-wrap"
          tableClassName="evx-table evtl-table"
          rows={sorted}
          rowKey={(t) => t.id}
          empty={L.empty}
          columns={[
            {
              key: 'name',
              header: L.colTemplate,
              render: (t) => (
                <div className="evtl-cell2">
                  <span className="evtl-name-row">
                    <Button className="evtl-name" onClick={() => onPreview?.(t.id)}>
                      {t.name}
                    </Button>
                    {t.isDefault && <span className="evtl-default">{L.defaultMark}</span>}
                    {t.version && <StatusBadge tone="neutral" className="evx-plain-tag">{t.version}</StatusBadge>}
                  </span>
                  <span className="evtl-sub">{fill(L.authorLine, { author: t.author, date: t.updatedAt })}</span>
                </div>
              ),
            },
            {
              key: 'type',
              header: L.colType,
              width: 104,
              render: (t) => (
                <div className="evtl-cell2">
                  <span>{t.typeLabel}</span>
                  <span className="evtl-sub">{t.preset}</span>
                </div>
              ),
            },
            {
              key: 'shape',
              header: L.colShape,
              width: 168,
              render: (t) =>
                t.compositionSub ? (
                  <div className="evtl-cell2">
                    <span>{t.composition}</span>
                    <span className="evtl-sub">{t.compositionSub}</span>
                  </div>
                ) : (
                  t.composition
                ),
            },
            {
              key: 'use',
              header: L.colUse,
              width: 256,
              render: (t) =>
                t.usage ? (
                  <div className="evtl-cell2">
                    <span>{t.usage}</span>
                    {t.lastUsed && <span className="evtl-sub">{t.lastUsed}</span>}
                  </div>
                ) : (
                  <span className="evtl-sub">{L.neverUsed}</span>
                ),
            },
            {
              key: 'action',
              header: '',
              width: 232,
              align: 'right',
              render: (t) => (
                <div className="evtl-acts">
                  <Button variant="ghost" size="sm" className="evtl-plain" onClick={() => onPreview?.(t.id)} data-testid={`evtl-preview-${t.id}`}>
                    {L.preview}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onEdit?.(t.id)} data-testid={`evtl-edit-${t.id}`}>
                    {L.edit}
                  </Button>
                  <Button variant="ghost" size="sm" className="evtl-plain" onClick={() => onDuplicate?.(t.id)} data-testid={`evtl-dup-${t.id}`}>
                    {L.duplicate}
                  </Button>
                  <Button variant="ghost" size="sm" className="evtl-plain evtl-more" aria-label={L.more} onClick={() => onMore?.(t.id)}>
                    <MoreGlyph size={16} />
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </section>
    </div>
  );
}
