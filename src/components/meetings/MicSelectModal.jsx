import { useEffect, useRef } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import Icon from '../shared/Icon.jsx';
import Select from '../shared/Select.jsx';
import { MIC_PERMISSION_GUIDE_URL } from '../oneonone/MicPermissionModal.jsx';

/**
 * MicSelectModal — 마이크 선택/권한 모달.
 *
 * Figma node-id=16920-36805(initial) / 36849(granted) / 36985(failed).
 * status: 'initial' | 'granted' | 'failed'.  volume: 0~100 (입력 음량 % 초기값).
 * granted 상태에서는 실제 마이크 입력을 AnalyserNode 로 측정해 입력 음량
 * 게이지(%·막대)를 실시간 갱신한다. 상태 전환은 caller(오케스트레이터)가 처리.
 * 모든 데이터/라벨은 caller 주입. 내부 fallback 없음.
 *
 * stream: 고른 마이크(MediaStream). 주면 게이지가 그 소리를 재고 마이크를 따로 열지 않는다
 *   (끄는 것도 caller 몫). null 이면 켜는 중이라 0% 로 둔다. 안 주면 기본 마이크를 연다.
 * deviceError: { text, footnote } — 권한 거부가 아니라 마이크를 못 켰을 때의 글.
 *   실패 표시 자리에 상태별 글 대신 그린다 (쓰던 마이크로 되돌아와 granted 여도).
 * labels.guideLink: 권한 거부 안내 끝의 링크 글([설정 안내]) — 새 탭으로 guideUrl 을 연다.
 *
 * 공용 창 틀(ModalShell)로 그린다 (PW-836). Esc·막 클릭·닫기 X 는 틀이 onClose 로 부른다.
 * 푸터에는 [뒤로] 와 상태별 주 버튼(권한 요청 / 시작)을 둔다 — 실패 상태는 [뒤로] 만.
 */
export default function MicSelectModal({
  devices,
  selectedDevice,
  status = 'initial',
  volume = 0,
  stream: givenStream,
  deviceError,
  guideUrl = MIC_PERMISSION_GUIDE_URL,
  baseUrl = '',
  labels,
  onRequestPermission,
  onSelectDevice,
  onStart,
  onBack,
  onClose,
}) {
  // 실시간 입력 음량 — granted 상태에서 마이크 레벨을 측정해 게이지에 반영.
  // 60fps 리렌더를 피하려고 state 대신 DOM(width·텍스트)을 직접 갱신한다.
  // stream 을 받으면 숫자는 아래 실측만 쓴다 — volume 으로 다시 그리면 두 값이 번갈아 보인다.
  const shownVolume = givenStream === undefined ? volume : 0;
  const fillRef = useRef(null);
  const pctRef = useRef(null);
  useEffect(() => {
    if (status !== 'granted' || givenStream === null) return undefined;
    const fillEl = fillRef.current;
    const pctEl = pctRef.current;
    let cancelled = false;
    let raf;
    let audioCtx;
    let ownStream;
    const opening = givenStream
      ? Promise.resolve(givenStream)
      : navigator.mediaDevices?.getUserMedia?.({ audio: true })
        .then((s) => { ownStream = s; return s; });
    opening
      ?.then((s) => {
        if (cancelled) { ownStream?.getTracks().forEach((t) => t.stop()); return; }
        audioCtx = new (window.AudioContext ?? window.webkitAudioContext)();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.85;
        audioCtx.createMediaStreamSource(s).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const END_BIN = Math.min(40, data.length); // 음성 대역(≈0.2–7.5kHz)만 측정
        const tick = () => {
          raf = requestAnimationFrame(tick);
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 1; i < END_BIN; i++) sum += data[i];
          const v = sum / (END_BIN - 1) / 255;
          // 볼륨 미터라 게이트 없이 √ 커브로 저음량을 살려 보여준다.
          const pct = Math.min(100, Math.round(Math.sqrt(v) * 140));
          if (fillEl) fillEl.style.width = `${pct}%`;
          if (pctEl) pctEl.textContent = `${pct}%`;
        };
        tick();
      })
      .catch(() => {}); // 실측 불가 — volume prop 값 그대로 표시
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ownStream?.getTracks().forEach((t) => t.stop());
      audioCtx?.close().catch(() => {});
      // 앞 마이크의 마지막 값이 남아 새 마이크의 음량처럼 보이지 않게 한다.
      if (fillEl) fillEl.style.width = '0%';
      if (pctEl) pctEl.textContent = '0%';
    };
  }, [status, givenStream]);

  const footer = (
    <>
      <button
        type="button"
        className="tl-group-modal-btn tl-group-modal-btn-secondary mtg-shell-back"
        onClick={onBack}
      >
        <Icon src="/icons-solid/arrow-left.svg" size={18} color="var(--text-secondary)" baseUrl={baseUrl} />
        <span>{labels.back}</span>
      </button>
      {status === 'initial' && (
        <button type="button" className="tl-group-modal-btn tl-group-modal-btn-primary" onClick={onRequestPermission}>
          {labels.requestButton}
        </button>
      )}
      {status === 'granted' && (
        <button type="button" className="tl-group-modal-btn tl-group-modal-btn-primary" onClick={onStart}>
          {labels.startButton}
        </button>
      )}
    </>
  );

  return (
    <ModalShell
      title={labels.title}
      description={labels.subtitle}
      titleId="mtg-mic-title"
      closeLabel={labels.close}
      onClose={() => onClose?.()}
      footer={footer}
      zIndex={9000}
      className="mtg-shell"
      bodyClassName="mtg-shell-body"
      testId="mtg-mic-modal"
    >
      <div className="mtg-mic-field">
        <span className="mtg-mic-field-label">{labels.deviceLabel}</span>
        <div className="mtg-mic-select">
          <Select
            className="mtg-mic-select-input"
            chevron={false}
            value={selectedDevice}
            onChange={(e) => onSelectDevice?.(e.target.value)}
          >
            {devices.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
          <Icon src="/icons-solid/chevron-down.svg" size={18} color="var(--text-tertiary, #b1b6be)" baseUrl={baseUrl} />
        </div>
      </div>

      <div className="mtg-mic-field">
        <div className="mtg-mic-volume-head">
          <span className="mtg-mic-field-label">{labels.volumeLabel}</span>
          <span className="mtg-mic-volume-pct" ref={pctRef}>{shownVolume}%</span>
        </div>
        <div className="mtg-mic-volume-track">
          <div className="mtg-mic-volume-fill" ref={fillRef} style={{ width: `${shownVolume}%` }} />
        </div>
      </div>

      {status === 'initial' && (
        <p className="mtg-mic-footnote">{labels.requestFootnote}</p>
      )}

      {status === 'granted' && !deviceError && (
        <p className="mtg-mic-granted">{labels.grantedText}</p>
      )}

      {(status === 'failed' || deviceError) && (
        <>
          <div className="mtg-mic-error">
            <Icon src="/icons-solid/alert-triangle.svg" size={18} color="var(--colors-background-bgErrorSolid, #f04438)" baseUrl={baseUrl} />
            <span>{deviceError?.text ?? labels.failedText}</span>
          </div>
          <p className="mtg-mic-footnote">
            {deviceError?.footnote ?? labels.failedFootnote}
            {!deviceError && labels.guideLink && (
              <>
                {' '}
                <a href={guideUrl} target="_blank" rel="noreferrer">{labels.guideLink}</a>
              </>
            )}
          </p>
        </>
      )}
    </ModalShell>
  );
}
