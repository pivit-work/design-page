import Icon from '../shared/Icon.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import AvatarFallback from './AvatarFallback.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import { pinnedName } from './teamNameColumn.js';

const { Row, Cell } = RosterTable;

function healthLevel(h) {
  if (h >= 8) return 'good';
  if (h >= 6) return 'warning';
  return 'error';
}

/**
 * 팀원 현황 표의 한 행. row.active=false 면 비활성 변형 (가운데 셀이 "초대 대기 중").
 *
 * row.inactiveLabel 이 있으면 비활성 변형의 가운데 셀에 labels.invitePending 대신 그 값을 쓴다.
 * 비활성 줄에는 초대를 기다리는 사람만 오지 않는다 — 퇴사자·계정만 꺼진 사람도 온다(PW-1093).
 *
 * row.snippetState 가 있으면 «오늘 스니핏» 칸을 넷으로 그린다 — 쓴 사람 «제출» · 토·일요일 빈칸 · 평일 종일 휴가 «휴가»
 * (labels.leaveSnippet · 점선 테두리 점) · 그 밖 «미제출» (admin-spec §2.3 · PW-2296). 휴가 점은 스니핏 헬스 추이의
 * 휴가 칸과 같은 점선 표시다.
 *
 * labels: 표 셀 텍스트. 헬스 아이콘은 /icons/check-heart.svg (ReportWeeklyRow 와 동일).
 *
 * 줄은 눌리지 않는다 — 오늘의 요약 표이고 사람의 상세는 구성원 설정에서 본다(admin-spec §7.1-A 분류 다 · PW-3451). `onRowClick` 은 없앴다.
 *
 * labels.emptyCell — 헬스·레드플래그 값이 없을 때 칸 글. 기본은 빈칸(§7.1 «빈 값은 비워 둔다» · PW-3451).
 * labels.weekendSnippet — 토·일요일에 안 쓴 칸 글. 기본 빈칸(§2.3 · «같은 줄 헬스체크·레드플래그 빈 칸과 같은 모양»).
 *
 * 🔴 레드플래그 칩의 경고 표시는 이모지(⚠)가 아니라 인라인 SVG 다 (PW-298).
 * 이모지는 OS·폰트마다 모양이 갈리고, 컬러 글리프가 흑백 UI 에서 혼자 튀며, 라틴/CJK
 * 폭이 달라 칩 안 정렬이 흔들린다. 무엇보다 `color` 를 상속하지 않아 **상태색을 줄 수
 * 없다** — 레드플래그처럼 색으로 상태를 말해야 하는 자리에서 특히 걸린다. 같은 행의
 * 헬스 아이콘과 동일하게 `Icon` + `currentColor` 로 그려 칩의 에러색을 그대로 받는다.
 */
export default function AdminTeamRow({ row, labels, baseUrl = '', renderAvatar }) {
  const avatar = renderAvatar ? renderAvatar(row) : <AvatarFallback row={row} />;

  if (!row.active) {
    return (
      <Row tone="muted">
        <Cell {...pinnedName()}>
          <div className="admin-team-name-cell">
            {avatar}
            <div>
              <div className="admin-team-name">{row.name}</div>
              <div className="admin-team-title">{row.title}</div>
            </div>
          </div>
        </Cell>
        <Cell><span className="admin-team-dept">{row.dept}</span></Cell>
        <Cell colSpan={3}><span className="admin-team-pending">{row.inactiveLabel ?? labels.invitePending}</span></Cell>
        <Cell><StatusBadge look="text" className="admin-pill is-inactive">{labels.inactiveStatus}</StatusBadge></Cell>
      </Row>
    );
  }

  const level = row.health != null ? healthLevel(row.health) : null;
  // 오늘 스니핏 칸 — 'submitted' · 'weekend'(토·일 · 안 씀) · 'leave'(평일 종일 휴가 · 안 씀) · 'missing'.
  // 값을 안 주는 화면은 종전처럼 snippetSubmitted 하나로 가른다.
  const snippetState = row.snippetState ?? (row.snippetSubmitted ? 'submitted' : 'missing');
  return (
    <Row tone={row.redFlag ? 'flagged' : undefined}>
      <Cell {...pinnedName()}>
        <div className="admin-team-name-cell">
          {avatar}
          <div>
            <div className="admin-team-name">{row.name}</div>
            <div className="admin-team-title">{row.title}</div>
          </div>
        </div>
      </Cell>
      <Cell><span className="admin-team-dept">{row.dept}</span></Cell>
      <Cell>
        {snippetState === 'weekend' ? (
          // 토·일요일에 안 쓴 사람 — 점 없이 빈칸 (admin-spec §2.3 · §7.1-A · PW-2296 · PW-3451). 헬스·레드플래그 빈 칸과 같은 모양
          <span className="admin-team-empty-cell">{labels.weekendSnippet ?? ''}</span>
        ) : (
          <div className={`admin-team-snippet${snippetState === 'submitted' ? ' is-submitted' : snippetState === 'leave' ? ' is-leave' : ''}`}>
            <div className="admin-team-snippet-dot" />
            <span className="admin-team-snippet-text">
              {snippetState === 'submitted'
                ? labels.submitted
                : snippetState === 'leave'
                  ? labels.leaveSnippet
                  : labels.notSubmitted}
            </span>
          </div>
        )}
      </Cell>
      <Cell>
        {level ? (
          <span className={`admin-team-health is-${level}`}>
            <Icon src="/icons/check-heart.svg" size={14} color="currentColor" baseUrl={baseUrl} />
            {row.health}
          </span>
        ) : (
          <span className="admin-team-empty-cell">{labels.emptyCell ?? ''}</span>
        )}
      </Cell>
      <Cell>
        {row.redFlag
          ? (
            <StatusBadge className="admin-pill is-redflag">
              <Icon src="/icons/alert-triangle.svg" size={12} color="currentColor" baseUrl={baseUrl} />
              {labels.detected}
            </StatusBadge>
          )
          : <span className="admin-team-empty-cell">{labels.emptyCell ?? ''}</span>}
      </Cell>
      <Cell><StatusBadge look="text" className="admin-pill is-active">{labels.activeStatus}</StatusBadge></Cell>
    </Row>
  );
}
