import AvatarPhoto from './AvatarPhoto';

/**
 * EvalTeamCommitteeAvatar — 캘리브레이션 위원회 화면의 사람 원(머리글자 위에 사진). 사진이 없거나 못 불러오면 머리글자.
 * 대상자 목록과 대상자 상세가 함께 쓴다 (2026-12-09 파일당 부품 하나로 뗌). 스타일 `.evtcx-avatar`(eval-cycle.css).
 */
export default function EvalTeamCommitteeAvatar({ name, photo }) {
  return (
    <span className="evtcx-avatar">
      <span aria-hidden="true">{(name || '?').trim().slice(0, 1)}</span>
      <AvatarPhoto photo={photo} name={name} />
    </span>
  );
}
