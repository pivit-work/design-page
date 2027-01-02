import ModalShell from '../shared/ModalShell.jsx';
import { RsStatCard, RsStatusBadge, RsStackBar } from './OkrResourcePieces.jsx';
import rowKey from './rowKey.js';
import { OKR_RESOURCE_DEFAULT_LABELS } from './okrResourceLabels.js';

/**
 * OkrResourceTeamModal — 조직 현황의 팀 상세 모달.
 * Figma 17478:24115: 1070 폭 모달, 부문명(18 Bold) → 팀명(30 Display Bold) →
 * '조직 인원 n명' → 스탯 4 → 멤버 행(아바타·이름·직군·상태 배지·% + 스택 바).
 *
 * 껍데기는 공용 창 틀(ModalShell · PW-836) — 사이드바(z 100) 위로 뜨도록 틀이 body 포털로
 * 그리고, ESC/오버레이/X 로 닫는다. 읽기만 하는 창이라 발(footer)이 없다. 부문명은 제목 위
 * 머리글(eyebrow)로 제목 칸 안에 둔다.
 *
 * `people` — 구성원을 창이 열린 뒤에 받을 때 `{ members, notice, more }`. notice 는 줄 대신 그릴 것(불러오는 중 ·
 * 실패 안내), more 는 줄 아래 [더 보기] 자리. 안 주면 지금처럼 team.members 를 그린다.
 */
export default function OkrResourceTeamModal({ team, people = null, onClose, labels: L = OKR_RESOURCE_DEFAULT_LABELS }) {
  if (!team) return null;
  const O = L.org;
  const members = people?.members ?? team.members ?? [];

  return (
    <ModalShell
      title={(
        <>
          <span className="rsx-modal-org">{team.org}</span>
          {team.name}
        </>
      )}
      description={O.modalHeadcount(team.size)}
      titleId="rsx-modal-title"
      onClose={onClose}
      zIndex={1000}
      className="okr-shell rsx-modal"
      bodyClassName="rsx-modal-body"
      footer={null}
    >
      <div className="rsx-stats">
        <RsStatCard label={O.total} value={L.people(team.size)} tone="brand" sub={team.sub} />
        <RsStatCard label={O.avg} value={`${team.pct}%`} />
        <RsStatCard label={O.overloaded} value={team.overloaded} tone={team.overloaded > 0 ? 'bad' : ''} />
        <RsStatCard label={O.missing} value={team.missing} />
      </div>
      {/* 하위 조직도 사람도 없는 조직(§9 빈 상태) — 조직 현황 첫 화면과 같은 안내 줄(rsx-add-note).
          하위 조직만 있고 사람이 없으면 문구가 사실과 달라 띄우지 않는다. */}
      {people?.notice ? people.notice : members.length === 0 && !team.subUnits ? (
        <p className="rsx-add-note">{O.empty}</p>
      ) : (
        <div className="rsx-modal-members">
          {members.map((member, i) => (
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
          {people?.more}
        </div>
      )}
    </ModalShell>
  );
}
