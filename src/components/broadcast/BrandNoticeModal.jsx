import { useLayoutEffect, useRef } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import Button from '../shared/Button.jsx';
import BrandNoticeText from './BrandNoticeText.jsx';
import { createWaveTransition } from './waveTransition.js';

/**
 * BrandNoticeModal — 서비스 이름 변경 같은 «특별 안내» 창 (Figma 18043:57514 · 창 18043:56673 · 2026-12-17).
 *
 * 화면 가운데 뜨는 창(공용 ModalShell · 폭 650). 창이 뜨면 맨 위 그림은 옛 그림이고 그 아래에는 옛 글(`before`)이 있다
 * (`before` 를 안 주면 비어 있다). 잠시 뒤 WebGL 파장이 창 위쪽 바깥에서 내려오며 창 전체를 훑는다 — 띠가 지나가는 자리에서
 * 그림이 새 그림으로 바뀌고, 옛 글이 가려지며 새 글(머리글 · 묶음 · 맺음말)이 띠를 따라 위에서부터 드러난다(`waveTransition.js`).
 * 본문만 굴러가며 아래 [확인] 한 개가 폭 가득 고정된다 — 닫기 X 와 [확인] 은 처음부터 눌린다.
 *
 * 글과 그림은 모두 props 다 — 이 부품은 문구를 갖지 않는다(데모 문구는 page wrapper 소유).
 *
 * @param {{ from: string, to: string, alt?: string, delay?: number, duration?: number }} hero 맨 위 그림(옛 → 새).
 *        `delay` 는 옛 그림을 보여 주는 시간, `duration` 은 파장이 창을 다 훑는 시간(ms)
 * @param {string} [eyebrow] 제목 위 작은 줄(«서비스명이»)
 * @param {string} title 큰 제목
 * @param {string} [lead] 제목 아래 설명. 줄바꿈(\n)을 그대로 보인다
 * @param {{ key?: string, title: string, items: string[] }[]} [sections] 묶음들 — 제목 + 점 목록
 * @param {string} [closing] 맺음말. 줄바꿈(\n)을 그대로 보인다
 * @param {{ eyebrow?: string, title: string, lead?: string, sections?: object[], closing?: string }} [before]
 *        그림이 바뀌기 전에 보이는 옛 글 한 벌(모양은 위 다섯 값과 같다). 화면 읽기 프로그램은 새 글만 읽는다
 * @param {string} confirmLabel 아래 버튼 글자
 * @param {string} closeLabel 닫기 X 의 접근성 이름
 * @param {() => void} onClose 닫기 X · Esc · 막 클릭
 * @param {() => void} [onConfirm] [확인]. 안 주면 onClose
 * @param {string|number} [playKey] 값이 바뀌면 효과가 처음부터 다시 돈다
 */
export default function BrandNoticeModal({
  hero,
  eyebrow,
  title,
  lead,
  sections = [],
  closing,
  before,
  confirmLabel,
  closeLabel,
  onClose,
  onConfirm,
  playKey,
  testId = 'brand-notice-modal',
}) {
  const heroRef = useRef(null);
  const revealRef = useRef(null);
  const concealRef = useRef(null);
  const hasBefore = Boolean(before);
  const { from, to, delay, duration } = hero;

  // 그리기 전에 건다 — 글이 한 번 보였다가 숨는 깜빡임이 없게
  useLayoutEffect(() => {
    const image = heroRef.current;
    const host = image?.closest('[role="dialog"]');
    if (!host) return undefined;
    // 띠에 밀려날 글 — 옛 글 · 새 글의 줄 하나하나
    const lines = revealRef.current.parentElement.querySelectorAll(
      '.brand-notice-eyebrow, .brand-notice-title, .brand-notice-lead, .brand-notice-section-title, .brand-notice-list > li, .brand-notice-closing',
    );
    const options = { from, to, image, reveal: [revealRef.current], conceal: [concealRef.current], push: [...lines] };
    if (delay !== undefined) options.delay = delay;
    if (duration !== undefined) options.duration = duration;
    const wave = createWaveTransition(host, options);
    return () => wave.destroy();
  }, [from, to, delay, duration, playKey, hasBefore]);

  return (
    <ModalShell
      className="brand-notice-modal"
      contentClassName="brand-notice-content"
      bodyClassName="brand-notice-body"
      ariaLabel={title}
      closeLabel={closeLabel}
      onClose={onClose}
      testId={testId}
      closeTestId="brand-notice-close"
      footer={(
        <Button className="tl-group-modal-btn tl-group-modal-btn-primary" onClick={onConfirm ?? onClose} data-testid="brand-notice-confirm">
          {confirmLabel}
        </Button>
      )}
    >
      <div
        ref={heroRef}
        className="wave-block brand-notice-hero"
        role={hero.alt ? 'img' : undefined}
        aria-label={hero.alt || undefined}
        aria-hidden={hero.alt ? undefined : true}
        data-testid="brand-notice-hero"
      />

      <div className="brand-notice-stack">
        <div ref={revealRef} className="brand-notice-text" data-testid="brand-notice-text">
          <BrandNoticeText eyebrow={eyebrow} title={title} lead={lead} sections={sections} closing={closing} />
        </div>
        {before && (
          <div ref={concealRef} className="brand-notice-text brand-notice-before" aria-hidden="true" data-testid="brand-notice-before">
            <BrandNoticeText
              eyebrow={before.eyebrow}
              title={before.title}
              lead={before.lead}
              sections={before.sections}
              closing={before.closing}
            />
          </div>
        )}
      </div>
    </ModalShell>
  );
}
