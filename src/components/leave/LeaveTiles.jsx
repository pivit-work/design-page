import { NoteText } from '../shared/SharedText.jsx';
import Tooltip from '../shared/Tooltip.jsx';

/**
 * 휴가 화면 숫자 칸 줄 — «내 휴가» 연차 카드 네 칸(PW-2564)을 꺼낸 것(pivit-work PW-2688).
 *
 * 칸은 매니저 KPI 칸(`ManagerStatTile` — stesslee 2026-05-09 의 `manager-kpi-card manager-stat-tile` ·
 * `manager-stat-label` · `manager-stat-value`) 그대로다. 같은 화면 연차 사용 촉진 카드의 «남은 연차 · 계획할 양 ·
 * 사용 계획 등록 기한» 세 칸도 이 줄을 써서 위 «연차» 네 칸과 같은 모양이 된다.
 *
 *   <LeaveTiles tiles={[{ key, label, value, valueAside, sub, tone, testId }]} />
 *
 * `tone` — 'brand'(사용 가능 강조) · 'warning'(소멸 · 기한 숫자). `valueAside` — 숫자 옆 작은 회색 글(«D-10»).
 * `valueTone` — 숫자 글자색만: 'empty'(값 0 «없음» · 읽을 회색) · 'danger'(음수 빨강). 칸 바탕(tone)은 그대로(pivit-work PW-3466).
 * `labelTitle` — 칸 이름 전체(길면 칸에서 «…»로 줄고 공용 말풍선으로 보인다).
 * `onClick` — 칸을 누를 수 있다(pivit-work PW-2816 «다른 휴가» 카드 → 부여 내역 그 종류). 생김새는 같고 `<button>` 으로 그린다.
 *
 * `layout` — 'band'(기본 · PW-2930): 칸들을 테두리 하나 안에 세로선으로 나눈 한 띠(«연차» 네 칸 · 촉진 세 칸).
 *   'row': 칸마다 테두리 · 한 줄 다섯 칸 · 높이는 내용만큼(«다른 휴가»). 글씨는 둘 다 매니저 KPI 칸 그대로.
 *
 * pivit-work PW-3470(새 기안 «휴가 종류» 카드 — 내 휴가 «다른 휴가» 칸과 같은 모양으로 고른다):
 *   `columns` — 'row' 의 칸 수. 숫자면 그 수로 고르게(휴대폰 2), 'auto' 면 폭에 맞춰 칸 폭 176 이상으로 채운다. 없으면 다섯 칸 그대로.
 *   `role` · `ariaLabel` — 줄 전체의 역할(고르는 줄이면 'radiogroup'). 칸의 `role` · `checked` 는 그 칸의 역할 · 골랐는지.
 *   `tone: 'muted'` — 숫자만 흐리게(남은 양 0 · 그래도 누를 수 있다). `tip` — 칸 전체의 말풍선. `clip` — 설명 줄 한 줄 «…».
 *
 * pivit-work PW-3191(내 휴가 칸을 누르면 그 종류로 휴가 신청 · 휴가 정본 S155 ②):
 *   `action` — 설명 줄의 브랜드색 글자 링크(«신청하기 ›» — 같은 화면 «부재 · 대결 설정 ›»과 같은 꼴). 기본은 설명 줄 오른쪽 끝,
 *   `actionInline` 이면 설명 줄 글 바로 뒤 « · » 다음. `actionTestId` — 그 글자의 시험 id.
 */
const COLUMNS = { auto: 'repeat(auto-fill, minmax(176px, 1fr))' };
export default function LeaveTiles({ tiles = [], layout = 'band', columns, role, ariaLabel, testId }) {
  const grid = columns ? { gridTemplateColumns: COLUMNS[columns] || `repeat(${columns}, minmax(0, 1fr))` } : undefined;
  return (
    <div className={`leave-tiles is-${layout}${columns ? ' is-sized' : ''}`} style={grid} role={role} aria-label={ariaLabel} data-testid={testId}>
      {tiles.map((x) => {
        const Tag = x.onClick ? 'button' : 'div';
        const tile = (
          <Tag
            key={x.key}
            type={x.onClick ? 'button' : undefined}
            onClick={x.onClick}
            role={x.role}
            aria-checked={x.role === 'radio' ? !!x.checked : undefined}
            className={`manager-kpi-card manager-stat-tile leave-tile${x.tone ? ` is-${x.tone}` : ''}${x.valueTone ? ` is-value-${x.valueTone}` : ''}${x.onClick ? ' is-openable' : ''}${x.clip ? ' is-clip' : ''}`}
            data-testid={x.testId}
            data-tone={x.tone || undefined}
          >
            {/* 칸 이름이 칸보다 길면 «…»로 줄이고 공용 말풍선(labelTitle)으로 전체 이름을 보인다(PW-2816). */}
            <Tooltip content={x.labelTitle} wrap={false}>
              <p className="manager-stat-label">{x.label}</p>
            </Tooltip>
            <p className="manager-stat-value">
              {x.value}
              {x.valueAside && <span className="leave-tile-aside">{x.valueAside}</span>}
            </p>
            {/* 설명 줄이 없는 칸도 그 줄 자리를 둔다 — 같은 화면 «연차» 칸(설명 줄 있음)과 높이가 같게(PW-2688 시안). */}
            {x.sub && x.action ? (
              <NoteText tone="read" data-testid={x.subTestId} className={x.actionInline ? undefined : 'leave-tile-note is-split'}>
                <span>{x.sub}</span>
                {x.actionInline && ' · '}
                <span className="leave-tile-action" data-testid={x.actionTestId}>{x.action}</span>
              </NoteText>
            ) : x.sub ? (
              <NoteText tone="read" data-testid={x.subTestId}>{x.sub}</NoteText>
            ) : (
              <NoteText aria-hidden="true">{'\u00a0'}</NoteText>
            )}
          </Tag>
        );
        return x.tip ? (
          <Tooltip key={x.key} content={x.tip}>
            {tile}
          </Tooltip>
        ) : (
          tile
        );
      })}
    </div>
  );
}
