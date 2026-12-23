import React, { useMemo } from 'react';
import CustomSelect from '../timeline/CustomSelect.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { FLAG_SVGS } from './flagSvgs.js';

/**
 * 조직도 «법인» 조각들 (pivit-work PW-3939 · 기획 screen-org-chart-entity.policy.md §2 ~ §5).
 * 모양 근거는 org_entity.css 머리 주석(디자이너 부품과 값).
 *
 * 법인 값 모양: `{ id, name, shortName, country, color }` — color 는 정해 둔 8색 이름
 * (green · blue · orange · violet · pink · teal · yellow · indigo). 모르는 이름이면 첫째 색.
 */

export const ENTITY_COLORS = ['green', 'blue', 'orange', 'violet', 'pink', 'teal', 'yellow', 'indigo'];

/** 색 이름 → 클래스(`--oe-c` 점 · 띠 / `--oe-bg` 딱지 바탕 / `--oe-fg` 딱지 글) */
export function entityTone(color) {
  return `oe-c-${ENTITY_COLORS.includes(color) ? color : ENTITY_COLORS[0]}`;
}

let codeByName = null;
/** 국가 이름(«대한민국» · «미국» · «Germany») → 나라 코드. 브라우저가 아는 이름표로 거꾸로 찾는다 */
export function countryCodeOf(name) {
  if (!name) return null;
  const key = String(name).trim().toLowerCase();
  if (/^[a-z]{2}$/.test(key) && FLAG_SVGS[key.toUpperCase()]) return key.toUpperCase();
  if (!codeByName) {
    codeByName = new Map();
    for (const locale of ['ko', 'en']) {
      let names;
      try {
        names = new Intl.DisplayNames([locale], { type: 'region' });
      } catch {
        continue;
      }
      for (const code of Object.keys(FLAG_SVGS)) {
        const n = names.of(code);
        if (n) codeByName.set(n.toLowerCase(), code);
      }
    }
    // 흔한 다른 이름
    codeByName.set('한국', 'KR');
    codeByName.set('남한', 'KR');
    codeByName.set('영국', 'GB');
  }
  return codeByName.get(key) ?? null;
}

/** 국기 — 이모지 대신 인라인 SVG(3:2). 모르는 나라면 아무것도 그리지 않는다 */
export function EntityFlag({ country, className = '' }) {
  const code = countryCodeOf(country);
  if (!code) return null;
  return (
    <span
      className={`oe-flag ${className}`.trim()}
      aria-hidden="true"
      data-flag={code}
      // 내용은 이 저장소에 옮겨 둔 고정 SVG 뿐이다(flagSvgs.js) — 바깥 값이 들어가지 않는다
      dangerouslySetInnerHTML={{ __html: FLAG_SVGS[code] }}
    />
  );
}

/** 국기 — 무대 SVG 안에 그릴 때(법인 지도 · pivit-work PW-3957) */
export function EntityFlagGlyph({ country, x, y, width, height }) {
  const code = countryCodeOf(country);
  if (!code) return null;
  // 위 EntityFlag 와 같은 고정 SVG 다
  return <svg x={x} y={y} width={width} height={height} aria-hidden="true" data-flag={code} dangerouslySetInnerHTML={{ __html: FLAG_SVGS[code] }} />;
}

/** 색 네모(범례 `.sq-comp-swatch` 와 같은 8 · r2) */
export function EntitySwatch({ color }) {
  return <span className={`oe-swatch ${entityTone(color)}`} aria-hidden="true" />;
}

/** 사람 이름 뒤 법인 딱지 — 색 네모 + 짧은 이름(정책 §4). 본사 사람에게는 쓰는 쪽이 넘기지 않는다 */
export function EntityBadge({ entity, className = '' }) {
  if (!entity) return null;
  return (
    <StatusBadge className={`oe-badge ${entityTone(entity.color)} ${className}`.trim()} data-entity-badge={entity.shortName}>
      <EntitySwatch color={entity.color} />
      {entity.shortName}
    </StatusBadge>
  );
}

/**
 * 스쿼드 «법인 N곳» 딱지 — 법인이 둘 이상일 때만(정책 §4). 마우스를 올리면 «한국 4 · 독일 2 · 미국 1».
 * @param {Array<{ shortName: string, count: number }>} mix 많은 순
 */
export function EntityCountBadge({ mix, L, className = '' }) {
  if (!mix || mix.length < 2) return null;
  const detail = mix.map((m) => `${m.shortName} ${m.count}`).join(' · ');
  return (
    <Tooltip content={detail} wrap={false}>
      <span className={`oe-count ${className}`.trim()} data-entity-count={mix.length} aria-label={`${L('entity.countBadge', { count: mix.length })} — ${detail}`}>
        {L('entity.countBadge', { count: mix.length })}
      </span>
    </Tooltip>
  );
}

/**
 * «전체 법인 ▾» — 네 탭 툴바 맨 왼쪽(정책 §5). 리스트 보기 조직 고르기와 같은 `.ol-filter` + `CustomSelect`.
 * 법인이 10개 이상이면 찾기 칸이 생긴다(§7-2).
 *
 * @param {string|null} value 고른 법인 id · null = 전체
 * @param {(id: string|null) => void} onChange
 * @param {Array<{ id, name, color, count: number }>} entities
 */
export function EntityPicker({ value, onChange, entities, L }) {
  const options = useMemo(
    () => [
      { value: '', label: L('entity.pickAll') },
      ...entities.map((e) => ({
        value: e.id,
        searchText: e.name,
        label: (
          <span className="oe-pick-label">
            <EntitySwatch color={e.color} />
            {e.name}
          </span>
        ),
        subLabel: L('entity.pickCount', { count: e.count }),
      })),
    ],
    [entities, L],
  );
  const picked = entities.find((e) => e.id === value);
  return (
    <span className={`ol-filter${picked ? ' is-selected' : ''}`} data-testid="org-entity-picker">
      <CustomSelect
        value={picked ? picked.id : ''}
        onChange={(v) => onChange(v ? v : null)}
        options={options}
        ariaLabel={L('entity.pickAria')}
        searchable={entities.length >= 10}
        valueText={
          picked ? (
            <span className="oe-pick-label">
              <EntitySwatch color={picked.color} />
              {picked.name}
            </span>
          ) : (
            L('entity.pickAll')
          )
        }
        size="sm"
      />
    </span>
  );
}
