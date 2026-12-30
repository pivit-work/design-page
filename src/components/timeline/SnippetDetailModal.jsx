import ListText from '../snippet/ListText.jsx';
import { useLayoutEffect, useRef, useState } from 'react';
import ModalLayer from '../shared/ModalLayer.jsx';
import { CloseGlyph } from '../shared/lineIcons.jsx';
import useTimelineData from './useTimelineData.js';
import { memberPalette } from './constants.js';
import { healthTier, healthLabel } from './snippetHealth.js';
import { useTimelineLabels } from './timelineLabels.js';

/**
 * SnippetDetailModal — 간트의 스니핏 블록을 클릭하면 뜨는 상세 팝오버.
 *
 * 배치 로직·셸(반경/그림자/닫기 버튼/여백)은 MeetingModal 의 캘린더판(`is-calendar`, 410)과
 * 같다 — 같은 간트 위에서 열리는 같은 종류의 팝오버라 다르게 생길 이유가 없다.
 * 본문(머리줄·글·점수·기여 KR·버튼)은 매니저 팀 스니핏 카드(stesslee `.mgr-ts-card`)를 따른다.
 *
 * 본문은 **넘겨받은 것만** 그린다. "누가 무엇까지 볼 수 있는가" 는 앱이 정해서
 * (member 는 팀원의 Summary·Tags·Health 만 — timeline-feed-view-spec §18)
 * text/health/tags 를 채워 보내고, 여기서는 없는 필드를 렌더하지 않는다.
 *
 * Props:
 *   snippet     { id, memberId, text, emptyText, timeLabel, dateLabel, health, healthNote, tags, canOpen,
 *                 filledCount, krs, projects }
 *               filledCount  작성 진행도 n/5 의 n (머리줄 끝에 붙는다)
 *               krs/projects [{ id, label, unresolved? }] — 연결된 KR·프로젝트 이름 줄.
 *                            unresolved 는 보는 사람이 볼 수 없는 연결 한 개의 줄(흐린 글자).
 *                            비었으면 그 줄을 그리지 않는다 (PW-1514).
 *               linkLabels   { krs, projects } — 칩 줄 위 작은 제목. 앱이 번역해 넘긴다.
 *   anchorRect  클릭한 블록의 DOMRect
 *   onClose     닫기
 *   onOpen      "스니핏 전체 보기" — 미주입이거나 canOpen=false 면 버튼을 숨긴다
 */
export default function SnippetDetailModal({ snippet, anchorRect, onClose, onOpen }) {
  const L = useTimelineLabels();
  const { members } = useTimelineData();
  const modalRef = useRef(null);
  const [pos, setPos] = useState({ left: 0, top: 0, opacity: 0 });

  useLayoutEffect(() => {
    if (!modalRef.current || !anchorRect) return;
    const m = modalRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 16;
    const VERT_MARGIN = 40;
    const HORIZ_MARGIN = 8;

    const anchorCenterX = (anchorRect.left + anchorRect.right) / 2;
    const placeOnLeft = anchorCenterX > vw / 2;

    let left = placeOnLeft ? anchorRect.left - m.width - gap : anchorRect.right + gap;
    left = Math.max(HORIZ_MARGIN, Math.min(left, vw - m.width - HORIZ_MARGIN));

    const anchorCenterY = (anchorRect.top + anchorRect.bottom) / 2;
    let top = anchorCenterY - m.height / 2;
    top = Math.max(VERT_MARGIN, Math.min(top, vh - m.height - VERT_MARGIN));

    setPos({ left, top, opacity: 1 });
  }, [anchorRect, snippet]);

  if (!snippet) return null;

  const member = (members || []).find((m) => m.id === snippet.memberId);
  const palette = memberPalette(member);
  const hasHealth = typeof snippet.health === 'number' && !Number.isNaN(snippet.health);
  const tags = snippet.tags || [];
  const krs = snippet.krs || [];
  const projects = snippet.projects || [];
  const linkLabels = snippet.linkLabels || {};
  const hasProgress = typeof snippet.filledCount === 'number';

  // 막·Esc·바깥 누르기는 공용 창 바탕(`ModalLayer`)이 갖는다(PW-1013). 누른 블록 옆에 붙어 뜨는
  // 창이라 막은 투명하게 둔다(`is-clear`) — 생김새는 그대로, 닫히는 동작만 다른 창과 같다.
  return (
    <ModalLayer onClose={onClose} className="is-clear">
      <div
        ref={modalRef}
        className="tl-meeting-modal is-calendar tl-snippet-detail-modal"
        data-testid="tl-snippet-detail"
        style={{ left: pos.left, top: pos.top, opacity: pos.opacity }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="tl-snippet-detail-title"
      >
        <div className="tl-meeting-modal-header">
          <button
            type="button"
            className="tl-meeting-modal-close"
            onClick={onClose}
            aria-label={L.close}
          >
            <CloseGlyph size={24} color="var(--colors-foreground-fgPrimary)" />
          </button>
        </div>

        <div className="tl-meeting-modal-body">
          {/* 작성자 + 작성 시각 */}
          <div className="tl-snippet-detail-head">
            <div className="tl-snippet-detail-avatar">
              {member?.photo ? (
                <img src={member.photo} alt="" />
              ) : (
                <span style={{ background: palette.solid }} />
              )}
            </div>
            <div className="tl-snippet-detail-who">
              <h2 id="tl-snippet-detail-title" className="tl-snippet-detail-name">
                {member?.name ?? L.snippet}
              </h2>
              <p className="tl-snippet-detail-when">
                {[
                  snippet.dateLabel,
                  snippet.timeLabel && L.snippetWrittenAt(snippet.timeLabel),
                  hasProgress && `${snippet.filledCount}/5`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {hasHealth && (
              <span
                className={`mgr-ts-score tl-snippet-detail-score is-${healthTier(snippet.health)}`}
              >
                {healthLabel(snippet.health, L.healthWords)} {snippet.health}
              </span>
            )}
          </div>

          {/* 본문 — 권한에 따라 요약만 올 수도 있다 */}
          {snippet.text ? (
            <ListText className="tl-snippet-detail-text" text={snippet.text} />
          ) : (
            <p className="tl-snippet-detail-empty">
              {snippet.emptyText || '내용이 비어 있습니다.'}
            </p>
          )}

          {snippet.healthNote && (
            <p className="tl-snippet-detail-note">{snippet.healthNote}</p>
          )}

          {(krs.length > 0 || projects.length > 0) && (
            <div className="tl-snippet-detail-links">
              {krs.length > 0 && (
                <LinkGroup
                  id="tl-snippet-detail-krs"
                  label={linkLabels.krs || '기여 KR'}
                  items={krs}
                />
              )}
              {projects.length > 0 && (
                <LinkGroup
                  id="tl-snippet-detail-projects"
                  label={linkLabels.projects || '프로젝트'}
                  items={projects}
                />
              )}
            </div>
          )}

          {tags.length > 0 && (
            <div className="tl-snippet-detail-tags">
              {tags.map((tag) => (
                <span key={tag} className="tl-snippet-tag">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {snippet.canOpen && onOpen && (
            <button
              type="button"
              className="tl-snippet-detail-open"
              onClick={() => {
                onClose();
                onOpen(snippet);
              }}
            >
              {L.snippetOpenFull}
            </button>
          )}
        </div>
      </div>
    </ModalLayer>
  );
}

/**
 * 연결 묶음 — 작은 제목 아래 이름을 한 줄씩. 매니저 팀 스니핏 카드의 「기여 KR」
 * (stesslee manager.css `.mgr-ts-kr`·`.mgr-ts-kr-label`·`.mgr-ts-kr-name`)와 같은 짜임:
 * 칩·색 표시 없이 제목으로 무엇인지 말한다. 태그 칩과 모양이 겹치지 않게 칩을 쓰지 않는다.
 */
function LinkGroup({ id, label, items }) {
  return (
    <div className="tl-snippet-detail-link-group">
      <p id={id} className="tl-snippet-detail-link-label">{label}</p>
      <ul className="tl-snippet-detail-link-list" aria-labelledby={id}>
        {items.map((item) => (
          <li
            key={item.id}
            className={`tl-snippet-detail-link-name${item.unresolved ? ' tl-snippet-detail-unresolved' : ''}`}
          >
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
