import { useRef, useState } from 'react';
import ChipFold from '../shared/ChipFold.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import MeetingEndConfirmModal from './MeetingEndConfirmModal.jsx';
import MeetingRecordContent from './MeetingRecordContent.jsx';
import MeetingShareContent from './MeetingShareContent.jsx';
import assetUrl from '../shared/assetUrl.js';
import useMicWave from '../shared/useMicWave.js';

/**
 * MeetingInProgressModal — "시작" 버튼 클릭 시 뜨는 회의 진행 중 모달.
 *
 * Figma node-id=16708-27390. 650x712, 녹음 중 배지 + 타이머 + 실시간 메모 + "회의 종료" 버튼.
 * "회의 종료" 클릭 시 MeetingEndConfirmModal 이 그 위에 뜬다.
 *
 * 모든 데이터/라벨은 caller 가 주입한다. 패키지 내부에는 fallback 이 없다.
 *
 * meeting.participants 가 "David · Kurt" 형식 문자열 또는 배열 둘 다 지원.
 */
function normalizeParticipants(participants) {
  if (!participants) return [];
  if (Array.isArray(participants)) return participants;
  return String(participants)
    .split(/[·,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function MeetingInProgressModal({
  meeting,
  baseUrl = '',
  onClose,
  // 진행 phase props — 모두 caller 주입
  mode = 'record',          // 'record' = 직접 녹음, 'memo' = 메모만 작성
  recorderName,             // 'record' 모드에서 "{recorderName}님이 녹음 중입니다."
  recorderAvatar,           // 녹음자 썸네일 이미지 URL (없으면 단색 원)
  timer,
  memo: memoProp,
  onMemoChange,
  onStopRecording,          // "녹음 종료만 하기" 클릭
  micStream,                // 녹음에 쓰는 마이크 — 주면 물결이 그 소리를 따르고 마이크를 따로 열지 않는다 (useMicWave stream)
  recordingStopped = false, // 'record' 모드에서 녹음만 종료된 상태 (회색 카드 "녹음만 종료됨.")
  // 진행 phase 메모 칸 위에 caller 가 넣는 노드 — Meet 회의의 머리 안내·[직접 녹음 켜기] 자리 (PW-1716).
  progressExtra,
  // 진행 phase 의 닫기 X 옆 버튼들 — 「미니 창 띄우기」 자리 (PW-1827). ModalShell 의 topActions 와 같은 모양.
  // 회의록·공유 단계에는 그리지 않는다 — 회의가 끝난 뒤라 띄울 미니 창이 없다.
  topActions,
  // record/share phase 에 그대로 forward (caller 주입)
  recordData,
  shareData,
  // 라벨 (caller 주입)
  labels,
  // 시작 phase: 'progress' (기본) | 'record' — completed 회의의 기록 보기용.
  initialPhase = 'progress',
  /** dimmed 클릭 핸들러 override — 녹음 중엔 caller 가 모달을 닫는 대신
   *  미니 위젯으로 축소한다 (16817:40938). 미지정 시 기존처럼 onClose. */
  onOverlayClick,
  // 회의 "종료" 확정 콜백 — status=completed 등 서버 반영을 caller 에서 처리.
  onEnd,
  // 진행 phase 의 [회의 종료] 버튼을 보일지 (PW-1825). 다른 사람이 시작한 회의에 «함께 들어간» 사람은
  // 회의를 끝내지 않는다 — caller 가 false 로 주고 그 자리에 secondaryAction 을 둔다.
  showEndButton = true,
  // 진행 phase 아래 줄의 보조 버튼 { label, onClick } (PW-1825) — 「녹음 종료만 하기」와 같은 모양.
  // 함께 들어간 사람의 [나가기 — 내 메모는 저장됩니다] · 회의가 끝난 뒤의 [회의 목록으로] 자리.
  secondaryAction,
  // 메모 칸을 읽기 전용으로 (PW-1825) — 시작한 사람이 회의를 끝내 함께 들어간 사람의 메모가 잠길 때.
  memoReadOnly = false,
  /* [PW-1958] 메모 칸 글자 수 한도 — 넘친 글자를 몰래 잘라 내지 않고 칸에서 멈춘다. 없으면 한도 없음. */
  memoMaxLength,
  // 메모 칸 아래 caller 가 넣는 노드 (PW-1825) — 「나와 회의록 담당자만 봅니다…」 안내 자리.
  memoFooter,
  // 회의록 단계의 [공유하기] 버튼을 보일지. 회의 담당자가 아니면 caller 가 false 로
  // 준다 (기획 screen-minutes-review §4.4 "공유하기 버튼 숨김").
  canShare = true,
  // [공유하기] 바로 위 한 줄 (pivit-work PW-2498 · review §3.8) — 확인하지 않은 AI 회의록일 때 caller 가 문구를 준다.
  // 버튼은 막지 않는다. 주지 않으면 버튼만 그린다.
  shareNotice,
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  // 'progress' = 회의 진행 중, 'record' = 종료 → 생성된 회의록, 'share' = 공유.
  const [phase, setPhase] = useState(initialPhase);
  // 녹음 중 파형 — 1on1 녹음 위젯과 같은 실시간 마이크 이퀄라이저 (9막대·28px).
  // 파형은 진행 중 단계에만 그려진다. 회의록·공유 단계에서 마이크를 열면 지난 회의를
  // 열기만 해도 브라우저가 마이크 권한을 묻고 탭에 마이크 표시가 뜬다.
  const waveRef = useRef(null);
  useMicWave(waveRef, {
    enabled: phase === 'progress' && mode === 'record' && !recordingStopped,
    barCount: 6,
    minPx: 3,
    maxPx: 20,
    stream: micStream,
  });
  const [internalMemo, setInternalMemo] = useState('');
  const memo = memoProp !== undefined ? memoProp : internalMemo;
  const handleMemoChange = onMemoChange ?? setInternalMemo;
  const [shareSubmitting, setShareSubmitting] = useState(false);
  const isRecord = phase === 'record';
  const isShare = phase === 'share';
  // share content 의 imperative submit() 호출용. 내부 mode/members 상태를
  // 외부에서 모르므로 ref 패턴으로 wiring.
  const shareContentRef = useRef(null);

  /**
   * "공유 완료" 버튼 클릭. share content 의 submit() 호출 → caller 의
   * onShareSubmit 이 비동기면 끝날 때까지 대기 후 모달 닫기. 호출 자체가 없거나
   * onShareSubmit 미주입이면 그냥 닫기 (옛 동작 유지).
   */
  const handleShareDone = async () => {
    if (shareSubmitting) return;
    const ref = shareContentRef.current;
    const result = ref?.submit?.();
    if (result && typeof result.then === 'function') {
      setShareSubmitting(true);
      try {
        await result;
      } catch {
        // 실패하면 닫지 않는다 — 고른 받는 사람을 그대로 두고 다시 누를 수 있게 한다.
        // 사유는 소비처가 알린다(앱은 「공유 실패」 토스트) (PW-966).
        return;
      } finally {
        setShareSubmitting(false);
      }
    }
    onClose?.();
  };

  const participants = normalizeParticipants(meeting?.participants);
  const subtitle = `${meeting.title}  •  ${meeting.time} ${labels.startedSuffix}`;

  // 하단 버튼 줄 — phase 에 따라 다른 버튼. 틀(ModalShell)의 푸터 칸에 끼운다.
  let footer;
  if (isShare) {
    footer = (
      <button
        type="button"
        className="mtg-progress-share-btn"
        onClick={handleShareDone}
        disabled={shareSubmitting}
      >
        {labels.shareDoneButton}
      </button>
    );
  } else if (isRecord) {
    const shareButton = (
      <button
        type="button"
        className="mtg-progress-share-btn"
        onClick={() => setPhase('share')}
      >
        {labels.shareButton}
      </button>
    );
    footer = canShare ? (
      shareNotice ? (
        <div className="mtg-record-share-foot">
          <p className="mtg-record-share-notice" data-testid="mtg-record-share-notice">{shareNotice}</p>
          {shareButton}
        </div>
      ) : shareButton
    ) : null;
  } else {
    footer = (
      <div className="mtg-progress-btn-row">
        {mode === 'record' && !recordingStopped && (
          <button
            type="button"
            className="mtg-progress-stoprec-btn"
            onClick={onStopRecording}
          >
            {labels.endRecordingOnly}
          </button>
        )}
        {secondaryAction && (
          <button
            type="button"
            className="mtg-progress-stoprec-btn"
            onClick={secondaryAction.onClick}
          >
            {secondaryAction.label}
          </button>
        )}
        {showEndButton && (
          <button
            type="button"
            className="mtg-progress-end-btn"
            onClick={() => setConfirmOpen(true)}
          >
            {labels.endButton}
          </button>
        )}
      </div>
    );
  }

  // 회의록·공유 단계는 머리(제목·배너)를 본문 안에 직접 그린다 — 틀의 제목 줄을 비우고
  // 창 이름은 ariaLabel 로 준다. 진행 단계만 틀의 제목 줄(제목 + 부제)을 쓴다.
  const headerless = isRecord || isShare;
  const headerlessLabel = isShare ? shareData?.labels?.title : recordData?.labels?.title;

  // 공용 창 틀(ModalShell)로 그린다 (PW-836). Esc·닫기 X 는 onClose, 막 클릭은 caller 의
  // onOverlayClick(녹음 중엔 닫지 않고 미니 위젯으로 접기)이 있으면 그것, 없으면 onClose.
  // 종료 확인 창이 위에 떠 있을 때의 Esc 는 확인 창의 몫이다 — 틀이 공용 확인 창
  // (.pw-confirm-overlay)을 보면 밑의 창을 닫지 않고, 확인 창이 Esc 를 취소로 받는다.
  return (
    <>
      <ModalShell
        title={headerless ? undefined : labels.title}
        description={headerless ? undefined : subtitle}
        titleId={headerless ? undefined : 'mtg-progress-title'}
        ariaLabel={headerless ? headerlessLabel : undefined}
        closeLabel={labels.close}
        topActions={headerless ? undefined : topActions}
        onClose={() => onClose?.()}
        onOverlayClick={onOverlayClick ?? undefined}
        footer={footer}
        zIndex={9000}
        className={`mtg-progress-shell${isRecord ? ' is-record-wide' : ''}`}
        contentClassName={`mtg-progress-shell-content${isRecord ? ' is-record-wide' : ''}`}
        bodyClassName={`mtg-progress-shell-body${isRecord ? ' is-record-wide' : ''}`}
      >
        {isShare ? (
          <MeetingShareContent
            ref={shareContentRef}
            meeting={meeting}
            baseUrl={baseUrl}
            {...shareData}
          />
        ) : isRecord ? (
          <MeetingRecordContent
            meeting={meeting}
            baseUrl={baseUrl}
            {...recordData}
          />
        ) : (
          <>
            {participants.length > 0 && (
              /* 참석자가 많으면 두 줄까지만 보이고 「외 N명」으로 연다(PW-2570) — 녹음 카드가 아래로 밀렸다. */
              <ChipFold
                className="mtg-progress-participants"
                testId="mtg-progress-participants"
                items={participants}
                getKey={(p) => p}
                renderItem={(p) => <StatusBadge key={p} className="mtg-progress-pill">{p}</StatusBadge>}
                moreLabel={(n) => (typeof labels.participantsMore === 'function' ? labels.participantsMore(n) : `외 ${n}명`)}
                lessLabel={labels.participantsLess || '접기'}
              />
            )}

            {mode === 'record' && !recordingStopped && (
              <div className="mtg-progress-rec-card">
                <div className="mtg-progress-rec-who">
                  {recorderAvatar ? (
                    <img
                      className="mtg-progress-rec-avatar"
                      src={assetUrl(baseUrl, recorderAvatar)}
                      alt=""
                    />
                  ) : (
                    <span className="mtg-progress-rec-avatar" aria-hidden="true" />
                  )}
                  <span className="mtg-progress-rec-name">
                    <b>{recorderName}</b>{labels.recordingSuffix}
                  </span>
                </div>
                <span className="mtg-progress-rec-time">{timer}</span>
                <div className="mtg-progress-rec-wave" aria-hidden="true" ref={waveRef}>
                  {[5, 5, 20, 12, 9, 12].map((h, i) => (
                    <span key={i} style={{ height: `${h}px` }} />
                  ))}
                </div>
              </div>
            )}

            {mode === 'record' && recordingStopped && (
              <div className="mtg-progress-rec-card is-stopped">
                <span className="mtg-progress-rec-time-sm">{timer}</span>
                <span className="mtg-progress-rec-stopped">{labels.recordingStoppedText}</span>
              </div>
            )}

            {progressExtra}

            <section className={`mtg-progress-section ${mode === 'memo' ? 'is-memo-only' : ''}`}>
              <label htmlFor="mtg-memo" className="mtg-progress-section-label">
                {labels.memoLabel}
              </label>
              <textarea
                id="mtg-memo"
                className="tl-snippet-textarea mtg-progress-field"
                placeholder={labels.memoPlaceholder}
                value={memo}
                readOnly={memoReadOnly}
                maxLength={memoMaxLength}
                onChange={(e) => handleMemoChange(e.target.value)}
              />
              {memoFooter}
            </section>
          </>
        )}
      </ModalShell>

      {confirmOpen && (
        <MeetingEndConfirmModal
          labels={labels.endConfirm}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            onEnd?.();
          }}
        />
      )}
    </>
  );
}
