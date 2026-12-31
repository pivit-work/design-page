import { useLayoutEffect, useRef, useState } from 'react';
import ModalLayer from '../shared/ModalLayer.jsx';
import { FieldError } from '../shared/FormField.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import Button from '../shared/Button.jsx';
import { CloseGlyph, FileTextGlyph, MoreGlyph, PencilGlyph, TrashGlyph, UserGlyph } from '../shared/lineIcons.jsx';
import useTimelineData from './useTimelineData.js';
import { useTimelineLabels } from './timelineLabels.js';

/**
 * MeetingModal — popover-style modal that opens when a meeting block is
 * clicked. Position is computed relative to the clicked block's bounding
 * rect: if the block sits in the right half of the viewport, the modal is
 * placed to its LEFT; otherwise it's placed to its RIGHT. Vertical center
 * is anchored to the block, then clamped to keep the modal in view.
 *
 * 「···」 더보기 (PW-1515, 기획서 screen-timeline-feed §13.4 · timeline-feed-view-spec §14-A):
 * `onEdit`·`onDelete` 를 주면 닫기 버튼 왼쪽에 같은 모양의 「···」 버튼이 생기고, 누르면
 * 「수정」·「삭제」 메뉴가 뜬다. 누가 고칠 수 있는지는 호스트가 정한다 — 못 고치는 일정이면
 * 두 콜백을 넘기지 않는다. 메뉴의 면·항목은 같은 타임라인의 셀 피커 메뉴(`.tl-cell-picker*`)이고,
 * 그 모양은 디자이너 필터 메뉴(`.tl-filter-menu`)다.
 * `onClaim` 을 주면 메뉴 맨 위에 「이어받기」가 선다 — 만든 사람이 퇴사한 일정을 재직 중인 참석자가 이어받을 때
 * (pivit-work PW-4119 · 기획서 §13.4-B). 누르면 메뉴만 닫히고 창은 남는다 — 이어받은 뒤 이 창이 새 주최자로 다시 그려진다.
 * `actionLabels` = { more, claim, edit, delete } (없으면 한국어 기본값).
 * `anchorRect` 가 없으면(주소로 바로 연 일정 — 누른 칸이 없다) 화면 가운데에 뜬다.
 * `meeting.minutes` = { id, heading, open, nameLine? } 가 있고 `onMinutesOpen` 을 주면 참석자·알림 칸 아래 «회의록» 칸을 그린다 —
 * 회의록이 이어진 구글 일정을 그 회의 참석자가 열 때 (pivit-work PW-2798 · 기획서 §5-C). nameLine 은 회의록 제목이 일정 제목과
 * 다를 때만 호스트가 싣는다(«회의록 이름 · …»). 칸 모양은 같은 창의 참석자·알림 칸과 같다.
 * `meeting.noOpen` 이면 내용을 가린 일정(동료의 «바쁨»)이라 제목·시각 아래 칸(참석자·알림·회의록)을 그리지 않는다 —
 * 참석자를 모르는데 «참석자 0명»으로 보이지 않게 (pivit-work PW-4437 · 기획서 §13.10).
 */
export default function MeetingModal({
  meeting,
  anchorRect,
  onClose,
  variant,
  onClaim,
  onEdit,
  onDelete,
  actionLabels,
  onMinutesOpen,
}) {
  const { members } = useTimelineData();
  const modalRef = useRef(null);
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ left: 0, top: 0, opacity: 0 });
  const [menuOpen, setMenuOpen] = useState(false);
  const hasActions = !!(onClaim || onEdit || onDelete);
  const words = useTimelineLabels();
  const L = { more: '더보기', claim: '이어받기', edit: '수정', delete: '삭제', ...actionLabels };
  // 메뉴 바깥(창 안의 다른 곳)을 누르거나 Esc 면 메뉴만 닫는다 — 창은 남는다.
  useDismissLayer(() => setMenuOpen(false), menuRef, '.tl-meeting-modal-more', menuOpen);

  // Compute position after the modal is mounted so we know its real size.
  useLayoutEffect(() => {
    if (!modalRef.current) return;
    const m = modalRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!anchorRect) {
      setPos({ left: Math.max(0, (vw - m.width) / 2), top: Math.max(0, (vh - m.height) / 2), opacity: 1 });
      return;
    }
    const gap = 16;
    // Mandatory viewport margins. The modal must stay >= 40 px from the top
    // and >= 40 px from the bottom of the viewport, even if that means it no
    // longer vertically centers on the meeting block.
    const VERT_MARGIN = 40;
    const HORIZ_MARGIN = 8;

    const anchorCenterX = (anchorRect.left + anchorRect.right) / 2;
    const placeOnLeft = anchorCenterX > vw / 2;

    let left = placeOnLeft
      ? anchorRect.left - m.width - gap
      : anchorRect.right + gap;
    left = Math.max(
      HORIZ_MARGIN,
      Math.min(left, vw - m.width - HORIZ_MARGIN)
    );

    const anchorCenterY = (anchorRect.top + anchorRect.bottom) / 2;
    let top = anchorCenterY - m.height / 2;
    top = Math.max(
      VERT_MARGIN,
      Math.min(top, vh - m.height - VERT_MARGIN)
    );

    setPos({ left, top, opacity: 1 });
  }, [anchorRect]);

  // Close on Escape
  if (!meeting) return null;

  // Resolve participants from member ids
  const participants = (meeting.participants || [])
    .map((pid) => members.find((m) => m.id === pid))
    .filter(Boolean);

  // Portal 로 body 에 렌더 — content-area(position:fixed)의 stacking context
  // 에서 탈출해서 사이드바/탑네비 등 모든 상위 요소를 덮도록.
  // 막·Esc·바깥 누르기는 공용 창 바탕(`ModalLayer`)이 갖는다(PW-1013). 누른 블록 옆에 붙어 뜨는
  // 창이라 막은 투명하게 둔다(`is-clear`) — 생김새는 그대로, 닫히는 동작만 다른 창과 같다.
  return (
    <ModalLayer onClose={onClose} className="is-clear">
      <div
        ref={modalRef}
        className={`tl-meeting-modal ${variant === 'calendar' ? 'is-calendar' : ''}`}
        style={{ left: pos.left, top: pos.top, opacity: pos.opacity }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="tl-meeting-modal-title"
      >
        {/* Header (close button) */}
        <div className="tl-meeting-modal-header">
          {hasActions && (
            <button
              type="button"
              className="tl-meeting-modal-close tl-meeting-modal-more"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={L.more}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              data-testid="meeting-modal-more"
            >
              <MoreGlyph size={24} color="var(--colors-foreground-fgPrimary)" />
            </button>
          )}
          {hasActions && menuOpen && (
            <div ref={menuRef} className="tl-cell-picker tl-meeting-modal-menu" role="menu">
              {onClaim && (
                <button
                  type="button"
                  className="tl-cell-picker-item"
                  role="menuitem"
                  data-testid="meeting-modal-claim"
                  onClick={() => {
                    setMenuOpen(false);
                    onClaim(meeting);
                  }}
                >
                  <span className="tl-cell-picker-ico">
                    <UserGlyph size={16} color="var(--colors-foreground-fgSecondary)" />
                  </span>
                  <span className="tl-cell-picker-body">
                    <span className="tl-cell-picker-title">{L.claim}</span>
                  </span>
                </button>
              )}
              {onEdit && (
                <button
                  type="button"
                  className="tl-cell-picker-item"
                  role="menuitem"
                  data-testid="meeting-modal-edit"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(meeting);
                  }}
                >
                  <span className="tl-cell-picker-ico">
                    <PencilGlyph size={16} color="var(--colors-foreground-fgSecondary)" />
                  </span>
                  <span className="tl-cell-picker-body">
                    <span className="tl-cell-picker-title">{L.edit}</span>
                  </span>
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  className="tl-cell-picker-item"
                  role="menuitem"
                  data-testid="meeting-modal-delete"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(meeting);
                  }}
                >
                  <span className="tl-cell-picker-ico">
                    <TrashGlyph size={16} color="var(--colors-foreground-fgSecondary)" />
                  </span>
                  <span className="tl-cell-picker-body">
                    <span className="tl-cell-picker-title">{L.delete}</span>
                  </span>
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            className="tl-meeting-modal-close"
            onClick={onClose}
            aria-label={words.close}
          >
            <CloseGlyph size={24} color="var(--colors-foreground-fgPrimary)" />
          </button>
        </div>

        {/* Body */}
        <div className="tl-meeting-modal-body">
          {/* Title block */}
          <div className="tl-meeting-modal-title-wrap">
            <div className="tl-meeting-modal-title-row">
              <div
                className="tl-meeting-modal-color-tag"
                style={{ background: meeting.color || '#15b79e' }}
              />
              <h2 id="tl-meeting-modal-title" className="tl-meeting-modal-title">
                {meeting.title}
              </h2>
            </div>
            <div className="tl-meeting-modal-time">
              <p>{meeting.timeLabel}</p>
              {/* 회의실 줄은 시각 줄 바로 아래, 반복 줄은 그 아래 (pivit-work PW-2637 · 정책서 §7.6 B · §7.8 C) */}
              {meeting.roomLabel && (
                <p className={meeting.roomGone ? 'tl-meeting-modal-room is-gone' : 'tl-meeting-modal-room'} data-testid="meeting-modal-room">
                  {meeting.roomLabel}
                </p>
              )}
              {meeting.repeatLabel && <p data-testid="meeting-modal-repeat">{meeting.repeatLabel}</p>}
            </div>
          </div>

          {/* Attendees + notification group */}
          {!meeting.noOpen && (
            <div className="tl-meeting-modal-sections">
              <section className="tl-meeting-modal-section">
                <div className="tl-meeting-modal-section-header">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M13.333 17.5v-1.667a3.333 3.333 0 0 0-3.333-3.333H5a3.333 3.333 0 0 0-3.333 3.333V17.5M14.167 9.167l1.666 1.666 3.334-3.333M11.25 5.833a3.333 3.333 0 1 1-6.667 0 3.333 3.333 0 0 1 6.667 0z"
                      stroke="var(--colors-text-textSecondary)"
                      strokeWidth="1.67"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>{L.attendees ? L.attendees(participants.length) : `참석자 ${participants.length}명`}</span>
                </div>
                <ul className="tl-meeting-modal-attendees">
                  {participants.map((p) => (
                    <li key={p.id} className="tl-meeting-modal-attendee">
                      <div className="tl-meeting-modal-avatar">
                        <img src={p.photo} alt={p.name} />
                      </div>
                      <div className="tl-meeting-modal-attendee-text">
                        <span className="tl-meeting-modal-attendee-name">{p.name}</span>
                        {meeting.organizer === p.id && (
                          <span className="tl-meeting-modal-attendee-role">{words.organizer}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {/* 퇴사 참석자를 못 불러온 일정 — 불러온 사람만 줄로 보이고 목록 아래 안내 한 줄 (pivit-work PW-2501 · 정책서 §15.2-A).
                    글자는 호스트가 준다. 일정 수정 창의 같은 안내와 같은 부품(FieldError)이다. */}
                {meeting.attendeesNotice && (
                  <FieldError role="status">{meeting.attendeesNotice}</FieldError>
                )}
              </section>

              {meeting.notification && (
                <section className="tl-meeting-modal-section">
                  <div className="tl-meeting-modal-section-header">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path
                        d="M5.833 6.667a4.167 4.167 0 0 1 8.334 0c0 2.341.591 3.943 1.252 4.961.557.859.835 1.288.825 1.408-.012.133-.04.184-.147.264-.097.072-.532.072-1.402.072H4.305c-.87 0-1.305 0-1.402-.072-.107-.08-.135-.131-.147-.264-.01-.12.268-.55.825-1.408.661-1.018 1.252-2.62 1.252-4.961zM7.5 16.667a2.5 2.5 0 0 0 5 0"
                        stroke="var(--colors-text-textSecondary)"
                        strokeWidth="1.67"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{meeting.notification}</span>
                  </div>
                </section>
              )}

              {meeting.minutes && onMinutesOpen && (
                <section className="tl-meeting-modal-section" data-testid="meeting-modal-minutes">
                  <div className="tl-meeting-modal-section-header">
                    <FileTextGlyph size={20} color="var(--colors-text-textSecondary)" />
                    <span>{meeting.minutes.heading}</span>
                  </div>
                  {meeting.minutes.nameLine && (
                    <span className="tl-meeting-modal-attendee-role">{meeting.minutes.nameLine}</span>
                  )}
                  <div>
                    <Button variant="secondary" size="sm" onClick={() => onMinutesOpen(meeting)}>
                      {meeting.minutes.open}
                    </Button>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </ModalLayer>
  );
}
