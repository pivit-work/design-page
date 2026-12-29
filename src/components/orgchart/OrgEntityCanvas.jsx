import React, { useLayoutEffect, useRef, useState } from 'react';
import { useFillToBottom, useOrgChrome, useOrgChromeEdgeReveal, useOrgChromeHidden, usePinPageX, ORG_VIEW_ATTR } from './orgChrome.js';
import { useOrgEntity } from './orgEntityContext.js';
import Icon from '../shared/Icon.jsx';
import Button from '../shared/Button.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import OrgTabNav from './OrgTabNav.jsx';
import { FoldToggleGlyph } from '../shared/lineIcons.jsx';
import EntityStage from './EntityStage.jsx';
import { EntityBadge, EntityFlag, entityTone } from './EntityParts.jsx';
import { OrgLabelsContext, makeOrgLabels } from './orgchart-labels.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

/**
 * 조직도 «법인» 탭 (pivit-work PW-3939 · 기획 screen-org-chart-entity.policy.md §2 · §5 · §6 · §7).
 *
 * 위 «법인 지도»(법인 카드를 모법인 깊이 줄로 놓고 모법인 → 자법인을 2px 선으로 잇는다) · 아래 «법인 상세»(① 조직 · ② 법인을 넘는 스쿼드 · ③ 사람).
 * `stage` 면 지도가 스쿼드 «한눈에»와 같은 무대 판(EntityStage · PW-3957), 아니면 근무지 탭 카드(`.op-city`) 규격의 카드 지도다.
 * 묶음 · 순서 · 수 · 문구 값은 소비자가 `model` 로 넘긴다(pivit-work `orgEntityModel.ts`) — 이 부품은 그리기만 한다.
 * 틀(머리 · 판 · 툴바 · 찾기 칸)은 근무지 탭(`OrgPlaceCanvas`)과 같다. 새 모양 값은 org_entity.css 머리 주석.
 *
 * @param {object} props
 * @param {'loading'|'failed'|'ready'} props.status
 * @param {() => void} [props.onRetry]  실패 [다시 시도] — 이 탭만 다시 부른다
 * @param {object|null} props.model  `{ entityCount, countryCount, total, rows, links, detail }`
 * @param {(entityId: string) => void} props.onPickCard  지도 카드 누름 — 상세가 그 법인으로
 * @param {{ value: string, onChange: (v: string) => void }} props.search
 * @param {(() => void) | null} [props.onManage]  어드민만 «법인 관리 ›»
 * @param {(() => void) | null} [props.onGoEditor]  어드민만 — 빈 법인 안내의 편집기 링크
 * @param {(unitId: string) => void} [props.onOpenUnit]  ① 조직 줄 — 조직도 탭 트리를 그 조직에 맞춰
 * @param {(squadId: string) => void} [props.onOpenSquad]  ② 스쿼드 줄 — 스쿼드 탭에서 그 스쿼드
 * @param {(person: object) => void} [props.onOpenPerson]  ③ 사람 줄 — 퍼블릭 카드
 * @param {() => void} [props.onMorePeople]  ③ «n명 더 보기»
 * @param {boolean} [props.stage]  법인 지도를 무대 판([2D | 3D])으로 — 앱의 공개 전 기능이 켠다
 * @param {string} props.headcount  서브라인 인원 글자
 * @param {(tab: string) => void} [props.onSubTabChange]
 * @param {boolean} [props.showProjectTab]
 * @param {import('react').ReactNode} [props.titleHelp]
 * @param {object|function} [props.labels]
 * @param {string} [props.baseUrl]
 */
export default function OrgEntityCanvas({
  status,
  onRetry,
  model,
  onPickCard,
  search,
  onManage,
  onGoEditor,
  onOpenUnit,
  onOpenSquad,
  onOpenPerson,
  onMorePeople,
  headcount,
  onSubTabChange,
  showProjectTab = false,
  titleHelp,
  labels,
  baseUrl = '',
  stage = false,
}) {
  const L = makeOrgLabels(labels);
  const entityPicker = useOrgEntity()?.picker ?? null;
  const query = search?.value ?? '';
  const viewRef = useRef(null);
  usePinPageX();
  // 무대 위 휠은 확대하면서 머리 · 탭 줄을 함께 접고, 위 가장자리 «메뉴» 손잡이로 꺼낸다 — 스쿼드 «한눈에»와 같다(정책 §2 «법인 지도 보기»)
  useOrgChrome(stage);
  const chromeHidden = useOrgChromeHidden();
  const edgeReveal = useOrgChromeEdgeReveal();
  useFillToBottom(viewRef, { prop: 'minHeight', key: 'entity' });

  const toolbar = (
    <div className="org-toolbar org-toolbar-left ol-toolbar op-toolbar" data-testid="org-entity-toolbar">
      {entityPicker}
      {search && (
        <label className={`ol-search${query ? ' has-value' : ''}`}>
          <Icon src="/icons/search-sm.svg" size={20} color="var(--text-tertiary)" baseUrl={baseUrl} />
          <input
            type="search"
            value={query}
            placeholder={L('entity.searchPlaceholder')}
            aria-label={L('entity.searchPlaceholder')}
            onChange={(e) => search.onChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') search.onChange(''); }}
            data-testid="org-entity-search"
          />
        </label>
      )}
      {status === 'ready' && model && (
        <span className="header-subtitle" data-testid="org-entity-result">
          <b>{L('entity.toolbarCount', { entities: model.entityCount, countries: model.countryCount })}</b>
        </span>
      )}
      {onManage && (
        <span className="oe-toolbar-end">
          <Button variant="secondary" size="sm" onClick={onManage} data-testid="org-entity-manage">{L('entity.manage')}</Button>
        </span>
      )}
    </div>
  );

  let body;
  if (status === 'loading') {
    body = (
      <div aria-busy="true" data-testid="org-entity-loading">
        <Skeleton width="100%" height={stage ? 560 : 160} radius="var(--radius-lg)" />
        <div className="oe-detail-loading">
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} width="100%" height={20} radius="var(--radius-xs)" />)}
        </div>
      </div>
    );
  } else if (status === 'failed' || !model) {
    body = (
      <EmptyState
        size="lg"
        className="op-empty"
        data-testid="org-entity-failed"
        role="alert"
        description={L('entity.loadFailed')}
        actions={onRetry ? <Button variant="secondary" size="sm" onClick={onRetry} data-testid="org-entity-retry">{L('entity.retry')}</Button> : null}
      />
    );
  } else {
    body = (
      <>
        {stage ? <EntityStage model={model} onPick={onPickCard} L={L} /> : <EntityMap model={model} onPickCard={onPickCard} L={L} />}
        {model.detail && (
          <EntityDetail
            detail={model.detail}
            query={query}
            onClearSearch={() => search?.onChange('')}
            onGoEditor={onGoEditor}
            onOpenUnit={onOpenUnit}
            onOpenSquad={onOpenSquad}
            onOpenPerson={onOpenPerson}
            onMorePeople={onMorePeople}
            L={L}
          />
        )}
      </>
    );
  }

  return (
    <OrgLabelsContext.Provider value={L}>
      <div className="content-area pj-content-area org-view-page" data-testid="org-entity-canvas" {...{ [ORG_VIEW_ATTR]: '' }}>
        {stage && chromeHidden && (
          <div className="sq-menu-edge-anchor">
            <div className="sq-menu-edge" data-testid="glance-menu-edge" role="button" tabIndex={0} aria-label={L('squad.pillar.menuEdgeLabel')} {...edgeReveal}>
              <span className="sq-menu-edge-tab" aria-hidden><span className="sq-menu-edge-glyph"><FoldToggleGlyph /></span>{L('squad.pillar.menuEdge')}</span>
            </div>
          </div>
        )}
        <div className="content-canvas">
          <div className="pj-header org-head org-title-row">
            <OrgTabNav active="entity" onSubTabChange={onSubTabChange} showProjectTab={showProjectTab} L={L} help={titleHelp} />
            <div className="header-subtitle">
              <b>{L('org.totalHeadcount')}</b>
              <span className="dot">&#8729;</span>
              <span className="brand-count" data-testid="org-entity-headcount">{headcount}</span>
            </div>
          </div>
          <div className="pj-body">
            <div ref={viewRef} className="canvas-area is-embedded is-list op-view">
              {toolbar}
              <div className="op-body">{body}</div>
            </div>
          </div>
        </div>
      </div>
    </OrgLabelsContext.Provider>
  );
}

const keyActivate = (fn) => (e) => {
  if (isEnterKey(e) || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};
const toneClass = (tone) => (tone == null ? 'op-tone-muted' : `op-tone-${tone % 8}`);

/** 법인 지도 — 모법인 깊이 줄마다 카드 · 모법인 → 자법인 2px 선(정책 §2 · §7-5 층을 내려 그린다 · 선 교차 허용) */
function EntityMap({ model, onPickCard, L }) {
  const wrapRef = useRef(null);
  const [paths, setPaths] = useState([]);
  const linkKey = model.links.map((l) => l.join('>')).join('|');
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const measure = () => {
      const box = wrap.getBoundingClientRect();
      const at = (id) => wrap.querySelector(`[data-entity-card="${id}"]`)?.getBoundingClientRect();
      const next = [];
      for (const [from, to] of model.links) {
        const a = at(from);
        const b = at(to);
        if (!a || !b) continue;
        const x1 = a.left + a.width / 2 - box.left + wrap.scrollLeft;
        const y1 = a.bottom - box.top;
        const x2 = b.left + b.width / 2 - box.left + wrap.scrollLeft;
        const y2 = b.top - box.top;
        const mid = (y1 + y2) / 2;
        next.push(`M${x1},${y1} V${mid} H${x2} V${y2}`);
      }
      setPaths((prev) => (prev.join() === next.join() ? prev : next));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(wrap);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [linkKey, model.rows]);

  return (
    <section data-testid="org-entity-map">
      <div className="op-country-head">
        <span className="pj-table-title">{L('entity.mapTitle')}</span>
        <span className="pj-table-subtitle">{L('entity.mapMeta', { count: model.total })}</span>
      </div>
      <div className="oe-map-scroll" ref={wrapRef}>
        <svg className="oe-map-lines" aria-hidden="true">
          {paths.map((d) => <path key={d} d={d} />)}
        </svg>
        {model.rows.map((row, i) => (
          <div key={i} className="oe-map-row">
            {row.map((card) => (
              <EntityCard key={card.id} card={card} onPick={() => onPickCard?.(card.id)} L={L} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/** 빈 법인 — 주 법인 인원 · 겸직 · 파견 받은 사람이 모두 0(정책 §2 «빈 상태») */
const isEmptyEntity = (card) => card.count === 0 && !card.concurrent && !card.dispatched;

function EntityCard({ card, onPick, L }) {
  const empty = isEmptyEntity(card);
  return (
    <article
      className={`op-city oe-card ${entityTone(card.color)}${card.selected ? ' is-open' : ''}${empty ? ' is-empty' : ''}`}
      data-entity-card={card.id}
    >
      <div
        role="button"
        tabIndex={0}
        aria-pressed={!!card.selected}
        className="op-city-head dept-card"
        onClick={onPick}
        onKeyDown={keyActivate(onPick)}
        data-testid="org-entity-card"
      >
        <span className="op-city-title">
          <span className="dept-name oe-card-name">
            <EntityFlag country={card.country} />
            <span className="oe-card-label">{card.name}</span>
            {card.isHq && <span className="oe-card-pill"><StatusBadge className="role-badge role-badge-self">{L('entity.hqPill')}</StatusBadge></span>}
          </span>
          <span className="dept-meta op-city-count">
            {L('entity.cardCount', { count: card.count })}
            {card.concurrent > 0 && ` ${L('entity.cardConcurrent', { count: card.concurrent })}`}
            {card.dispatched > 0 && (
              <span className="oe-line-sub oe-card-dispatched" data-testid="org-entity-card-dispatched">{L('entity.dispatchedIn', { count: card.dispatched })}</span>
            )}
          </span>
        </span>
        {card.rep && <span className="oe-card-sub">{L('entity.cardRep', { name: card.rep })}</span>}
        {empty ? (
          <span className="oe-card-sub" data-testid="org-entity-card-empty">{L('entity.cardEmpty')}</span>
        ) : card.bars.length > 0 && (
          <>
            <span className="op-bar" aria-hidden="true">
              {card.bars.map((g) => (
                <span key={g.key} className="op-bar-seg" style={{ width: `${(g.count / Math.max(1, card.barTotal)) * 100}%` }}>
                  <span className={`op-bar-fill ${toneClass(g.tone)}`} />
                </span>
              ))}
            </span>
            <span className="sq-comp-legend op-legend">
              {card.bars.map((g) => (
                <span key={g.key} className="sq-comp-item">
                  <span className={`sq-comp-swatch ${toneClass(g.tone)}`} aria-hidden="true" />
                  <span className="sq-comp-name">{g.name}</span>
                  <span className="sq-comp-raw">{L('entity.cardCount', { count: g.count })}</span>
                </span>
              ))}
            </span>
          </>
        )}
      </div>
    </article>
  );
}

/** 법인 상세 ① 조직 · ② 법인을 넘는 스쿼드 · ③ 사람 */
function EntityDetail({ detail, query, onClearSearch, onGoEditor, onOpenUnit, onOpenSquad, onOpenPerson, onMorePeople, L }) {
  const card = detail.card;
  const empty = isEmptyEntity(card);
  return (
    <section className={`oe-detail ${entityTone(card.color)}`} data-testid="org-entity-detail" data-entity={card.id}>
      <div className="op-country-head">
        <span className="pj-table-title oe-detail-title">
          <EntityFlag country={card.country} />
          {card.name}
          {card.isHq && <StatusBadge className="role-badge role-badge-self">{L('entity.hqEntity')}</StatusBadge>}
        </span>
        <span className="pj-table-subtitle oe-detail-meta">
          {L('entity.detailMeta', { country: card.country, timezone: detail.timezone })}
          {' · '}
          {card.rep ? L('entity.detailRep', { name: card.rep }) : L('entity.detailRepNone')}
        </span>
      </div>

      <>
          <div className="oe-panels">
            <div className="dept-card oe-panel" data-testid="org-entity-units">
              <div className="oe-panel-head">{L('entity.unitsTitle', { count: detail.units.length })}</div>
              {detail.units.map((u) => (
                <div
                  key={u.id}
                  role="button"
                  tabIndex={0}
                  className="oe-line"
                  onClick={() => onOpenUnit?.(u.id)}
                  onKeyDown={keyActivate(() => onOpenUnit?.(u.id))}
                  data-entity-unit={u.name}
                >
                  <span className="oe-line-text">
                    <span className="member-name">{u.name}</span>
                    <span className="oe-line-sub">
                      {u.head ? L('entity.unitHead', { name: u.head, count: u.teams }) : L('entity.unitTeams', { count: u.teams })}
                    </span>
                  </span>
                  <span className="oe-line-end">{L('entity.cardCount', { count: u.count })}</span>
                </div>
              ))}
            </div>
            <div className="dept-card oe-panel" data-testid="org-entity-squads">
              <div className="oe-panel-head">{L('entity.squadsTitle', { count: detail.squads.length })}</div>
              {detail.squads.length === 0 ? (
                <p className="oe-panel-empty" data-testid="org-entity-squads-empty">{L('entity.emptySquads')}</p>
              ) : detail.squads.map((sq) => (
                <div
                  key={sq.id}
                  role="button"
                  tabIndex={0}
                  className="oe-line"
                  onClick={() => onOpenSquad?.(sq.id)}
                  onKeyDown={keyActivate(() => onOpenSquad?.(sq.id))}
                  data-entity-squad={sq.name}
                >
                  <span className="sq-color-box" style={{ background: sq.color }} aria-hidden="true" />
                  <span className="oe-line-text">
                    <span className="oe-line-name">
                      <span className="member-name">{sq.name}</span>
                      {sq.statusLabel && <StatusBadge status={sq.status} className="pj-card-status sq-status">{sq.statusLabel}</StatusBadge>}
                    </span>
                    <span className="oe-line-sub">{[sq.lead && L('entity.squadLead', { name: sq.lead }), sq.period].filter(Boolean).join(' · ')}</span>
                    <span className="op-bar oe-squad-bar" aria-hidden="true">
                      {sq.mix.map((m) => (
                        <span key={m.key} className="op-bar-seg" style={{ width: `${(m.count / Math.max(1, sq.total)) * 100}%` }}>
                          <span className={`oe-bar-fill ${entityTone(m.color)}`} />
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="oe-count">{L('entity.squadMix', { entities: sq.mix.length, count: sq.total })}</span>
                </div>
              ))}
            </div>
          </div>
          {/* 사람이 없는 법인도 ① ② 칸은 그대로 — 빈 칸 문구가 그 자리에 선다(확인 8 J ②) */}
          {empty ? (
            <EmptyState
              size="lg"
              className="op-empty"
              data-testid="org-entity-empty"
              description={L('entity.emptyPeople')}
              actions={onGoEditor ? <Button variant="ghost" size="sm" onClick={onGoEditor} data-testid="org-entity-go-editor">{L('entity.goEditor')}</Button> : null}
            />
          ) : (
            <EntityPeople people={detail.people} query={query} onClearSearch={onClearSearch} onOpenPerson={onOpenPerson} onMore={onMorePeople} L={L} />
          )}
        </>
    </section>
  );
}

function EntityPeople({ people, query, onClearSearch, onOpenPerson, onMore, L }) {
  const cols = [L('entity.col.name'), L('entity.col.title'), L('entity.col.unit'), L('entity.col.place')];
  return (
    <div className="oe-people" data-testid="org-entity-people">
      <div className="op-country-head">
        <span className="pj-table-title">{L('entity.peopleTitle')}</span>
        <span className="pj-table-subtitle oe-detail-meta">
          {people.concurrent > 0
            ? L('entity.peopleMetaConcurrent', { count: people.total, concurrent: people.concurrent })
            : L('entity.peopleMeta', { count: people.total })}
          {people.dispatched > 0 && ` · ${L('entity.dispatchedIn', { count: people.dispatched })}`}
        </span>
      </div>
      {people.groups.length === 0 ? (
        query.trim() ? (
          <FilteredEmpty size="lg" className="op-empty" text={L('entity.searchEmpty')} clearLabel={L('list.searchClear')} onClear={onClearSearch} testId="org-entity-search-empty" />
        ) : (
          <EmptyState size="lg" className="op-empty" data-testid="org-entity-search-empty" description={L('entity.emptyOwnPeople')} />
        )
      ) : (
        <div className="dept-card oe-table-card">
          <table className="ol-table oe-table">
            <thead>
              <tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {people.groups.map((g) => (
                <React.Fragment key={g.key}>
                  <tr className="rt-group" data-entity-group={g.title}>
                    <td colSpan={4}>{g.title}</td>
                  </tr>
                  {g.rows.map((p) => (
                    <tr
                      key={`${g.key}:${p.id}`}
                      tabIndex={0}
                      className="oe-person-row"
                      onClick={() => onOpenPerson?.(p)}
                      onKeyDown={keyActivate(() => onOpenPerson?.(p))}
                      data-entity-person={p.name}
                    >
                      <td>
                        <span className="oe-person-name">
                          <span className="ol-name">{p.name}</span>
                          {p.entity && <EntityBadge entity={p.entity} />}
                          {(p.badges || []).map((b) => (
                            <StatusBadge key={b.text} className={`role-badge role-badge-${b.tone}`}>{b.text}</StatusBadge>
                          ))}
                          {p.note && <span className="oe-person-note">{p.note}</span>}
                        </span>
                      </td>
                      <td>{p.title || ''}</td>
                      <td>{p.unit || ''}</td>
                      <td>{p.place || ''}</td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          {people.hidden > 0 && onMore && (
            <div className="oe-more">
              <LoadMoreButton onClick={onMore} testId="org-entity-more" label={L('entity.more', { count: people.hidden })} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

