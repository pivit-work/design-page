import Icon from '../shared/Icon.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import UnitPath from '../shared/UnitPath.jsx';
import { rowOpenProps } from '../shared/rowOpen.js';
import { RsStatCard, RsStatusBadge, RsStackBar, RsBullets } from './OkrResourcePieces.jsx';
import rowKey from './rowKey.js';
import { OKR_RESOURCE_DEFAULT_LABELS } from './okrResourceLabels.js';

/**
 * OkrResourceOrg — 내 리소스 '조직 현황' 뷰 (부문장).
 * Figma 17478:23640.
 *
 * 스탯 4(조직 인원/평균 투입/과부하 인원/미입력) → 하위 팀 카드(팀명+[팀]태그+
 * 리드, 평균%, 스택 바 + 우측 '인원/입력/평균 투입' 메타, 색상 불릿, > 화살표
 * → onOpenTeam) → '직속 구성원' 섹션(간단 멤버 행: 이름·직함·배지·%·바).
 *
 * 호스트가 `data.path`(`UnitPath` 의 { label, foldedLabel, items })를 주면 맨 위 조직 이름 대신 경로를 그리고,
 * `onOpenUnit(team)` 을 주면 줄 어디를 눌러도 그 조직으로 내려간다(정책서 §3-3 · §7 · PW-4027). 안 주면 종전대로
 * 화살표가 `onOpenTeam` 을 부른다. `data.leaf` 는 하위 조직이 없는 조직 — 구성원 제목이 «구성원»이다. `team.tag` 는 조직
 * 단계 이름(없으면 `null` — 딱지를 안 그린다), `more` 는 구성원 줄 끝의 [더 보기] 자리.
 *
 * `member.pct` 가 `null` 이면 % 숫자를 그리지 않는다 — 그 달 투입을 안 넣은 사람(상태 «미입력»)이 «0%»로 읽히지 않게(PW-4027).
 *
 * 하위 조직도 직속 구성원도 없으면 빈 '직속 구성원' 제목 대신 안내 한 줄(정책서 §9 「하위 유닛·
 * 직속 구성원 모두 없는 유닛 → 빈 상태 안내」 · PW-1499). 모양은 같은 캔버스의 안내 줄(rsx-add-note).
 */
export default function OkrResourceOrg({ data, icons, baseUrl = '', onOpenTeam, onOpenUnit, more, labels: L = OKR_RESOURCE_DEFAULT_LABELS }) {
  const O = L.org;
  const open = onOpenUnit ?? onOpenTeam;
  const empty = data.teams.length === 0 && data.directs.length === 0;
  return (
    <div className="rsx-org">
      {data.path ? <UnitPath {...data.path} /> : <p className="rsx-scope-label">{data.label}</p>}
      <div className="rsx-stats">
        <RsStatCard label={O.total} value={L.people(data.stats.total)} tone="brand" sub={data.stats.sub} />
        <RsStatCard label={O.avg} value={`${data.stats.avg}%`} />
        <RsStatCard label={O.overloaded} value={data.stats.overloaded} tone={data.stats.overloaded > 0 ? 'bad' : ''} />
        <RsStatCard label={O.missing} value={data.stats.missing} empty={data.stats.missing === 0} />
      </div>

      {data.teams.map((team, i) => (
        <div
          className={`rsx-member is-team${onOpenUnit ? ' is-openable' : ''}`}
          key={rowKey(team, i)}
          onClick={onOpenUnit ? rowOpenProps({ onOpen: () => onOpenUnit(team) }).onClick : undefined}
        >
          <div className="rsx-member-main">
            <div className="rsx-member-head">
              <div className="rsx-member-who">
                <span className="rsx-member-name">{team.name}</span>
                {team.tag !== null && <StatusBadge className="rsx-tag is-sm">{team.tag ?? O.teamTag}</StatusBadge>}
                <span className="rsx-member-role">{O.lead(team.lead)}</span>
              </div>
              <span className="rsx-member-pct">{team.pct}%</span>
            </div>
            <div className="rsx-member-bar-row">
              <RsStackBar segments={team.segments} total={team.pct} />
              <div className="rsx-member-meta">
                <p>{O.size(team.size)}</p>
                <p>{O.entered(team.entered)}</p>
                <p>{O.avgMeta(team.pct)}</p>
              </div>
            </div>
            <RsBullets items={team.bullets} />
          </div>
          <button
            type="button"
            className="rsx-caret-btn is-forward"
            onClick={() => open?.(team)}
            aria-label={O.openTeamAria(team.name)}
          >
            <Icon src={icons.chevronDown} size={24} color="var(--text-tertiary)" baseUrl={baseUrl} />
          </button>
        </div>
      ))}

      {empty && <p className="rsx-add-note">{O.empty}</p>}
      {data.directs.length > 0 && (
        <div className="rsx-directs">
          <p className="rsx-add-eyebrow">{data.leaf ? O.members : O.directs}</p>
          {data.directs.map((member, i) => (
            <div className="rsx-member is-slim" key={rowKey(member, i)}>
              <div className="rsx-member-main">
                <div className="rsx-member-head">
                  <div className="rsx-member-who">
                    <img className="rsx-avatar" src={member.avatar} alt={member.name} draggable={false} />
                    <span className="rsx-member-name">{member.name}</span>
                    <span className="rsx-member-role">{member.role}</span>
                    <RsStatusBadge status={member.status} labels={L} />
                  </div>
                  {member.pct != null && <span className="rsx-member-pct">{member.pct}%</span>}
                </div>
                <div className="rsx-member-bar-row">
                  <RsStackBar segments={member.segments} total={member.pct ?? 0} />
                </div>
              </div>
            </div>
          ))}
          {more}
        </div>
      )}
    </div>
  );
}
