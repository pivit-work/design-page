import { useMemo, useRef, useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import OkrContextAnalysisResult from './OkrContextAnalysisResult.jsx';
import { UploadCloudGlyph } from '../shared/lineIcons.jsx';
import { makeOkrLabels } from './okr-labels.jsx';

/**
 * OkrContextSetupModal — OKR 컨텍스트 설정 모달 (관리자 전용).
 * Figma 17332:22101. OKR 설정 마법사와 같은 800×1118 크기 — 껍데기는 공용 창 틀(ModalShell ·
 * PW-836)에 `okr-wz-modal` 크기 변형을 얹는다. 제목 줄(배지·「선택사항」)은 틀의 제목 칸 안에 둔다.
 *
 * 구성: 타이틀 + [관리자 전용] 배지 + '선택사항' → 안내 2줄 → 지식 소스 업로드
 * 드롭존 → AI 분석(키워드·전략 테마 추출) 섹션 → 푸터 [전략 캔버스 작성 →] [OKR 설정 시작 →].
 *
 * 콜백은 전부 선택 주입:
 *  - onAddFiles(File[]) — 드롭존 클릭/드래그앤드롭. 미주입이면 표시 전용(데모).
 *  - onAnalyze() — [AI 분석]. 미주입이면 눌러도 아무 일 없음.
 *  - onConfirmAnalysis() — 결과 카드의 [확인 — OKR 마법사에서 사용] (pivit-work PW-1363).
 *
 * AI 분석 상태(선택 · PW-1363 — 정책 §3-3). 결과는 컨텍스트 설정 화면과 같은 카드
 * (OkrContextAnalysisResult)로 시안의 빈 결과 칸 자리에 그린다. 아무것도 안 주면 시안 그대로 빈 칸.
 *  - analysis — { summary, themes, keywords, status, sourceCount } | null
 *  - analyzing / analyzeFailed / confirmingAnalysis
 *  - analyzeDisabledReason — 주면 [AI 분석]을 끄고 이 문구를 툴팁(title)으로 단다(다 읽은 소스 0건 등).
 *  - analysisNotice — 분석 칸 위에 그릴 호스트 노드(체험 AI 소진 안내 등).
 *  - analysisLabels — 분석 칸 문구 { run, rerun, running, failed, retry, result: {...} }.
 *  - onStartCanvas() — 푸터 [전략 캔버스 작성 →]. 미주입이면 그리지 않는다 (okr-policy §2I.1 «나가는 길은 둘» · pivit-work PW-4258).
 *  - onStartOkr() — 푸터 CTA. 미주입이면 버튼 비활성(시안의 disabled 상태).
 *
 * 문구 주입(선택):
 *  - dropzoneHint — 드롭존 형식 안내. 호스트가 서버가 실제로 받는 형식을 알려 줄 때 쓴다
 *    (pivit-work PW-1223 — 서버가 글자를 뽑을 수 있는 형식만 받게 됐다). 미주입이면 시안 문구.
 *
 * 업로드/외부링크 아이콘은 공용 에셋에 없어 인라인 SVG 로 그린다
 * (OkrContextSetupCanvas 와 동일 규약).
 */
const ANALYSIS_LABELS = {
  run: 'AI 분석',
  rerun: '다시 분석',
  running: '소스를 분석하고 있습니다… (평균 30초)',
  failed: 'AI 분석에 실패했습니다. 컨텍스트 없이도 OKR 설정은 진행할 수 있습니다.',
  retry: '다시 시도',
};

export default function OkrContextSetupModal({
  onClose,
  onAddFiles,
  onAnalyze,
  onStartOkr,
  onStartCanvas,
  dropzoneHint,
  analysis = null,
  analyzing = false,
  analyzeFailed = false,
  onConfirmAnalysis,
  confirmingAnalysis = false,
  analyzeDisabledReason,
  analysisNotice = null,
  analysisLabels,
  // 창 문구 — 소비자가 번역을 넘긴다(PW-2415). 안 넘기면 종전 한국어.
  labels,
}) {
  const L = useMemo(() => makeOkrLabels(labels), [labels]);
  const AL = { ...ANALYSIS_LABELS, ...(analysisLabels || {}) };
  const analyzeDisabled = analyzing || !!analyzeDisabledReason;
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (list) => {
    const files = [...(list ?? [])];
    if (files.length) onAddFiles?.(files);
  };

  return (
    <ModalShell
      title={(
        <span className="okr-ctx-head">
          <span className="okr-ctx-head-left">
            {L('context.title')}
            <StatusBadge className="okr-ctx-admin-badge">{L('context.adminOnly')}</StatusBadge>
          </span>
          <span className="okr-ctx-optional">{L('context.optional')}</span>
        </span>
      )}
      titleId="okr-ctx-title"
      onClose={onClose}
      zIndex={1000}
      className="okr-shell okr-wz-modal"
      bodyClassName="okr-shell-body"
      footer={(
        <>
          <span className="okr-wz-footer-hint">{L('context.footerHint')}</span>
          {onStartCanvas && (
            <button type="button" className="okr-btn is-outline" onClick={() => onStartCanvas()}>
              {L('context.startCanvas')}
            </button>
          )}
          <button type="button" className="okr-btn is-brand" disabled={!onStartOkr} onClick={() => onStartOkr?.()}>
            {L('context.start')}
          </button>
        </>
      )}
    >
      <div className="okr-ctx-intro">
        <p className="okr-ctx-intro-desc">
          {L('context.intro')}
        </p>
        <p className="okr-ctx-intro-note">{L('context.introNote')}</p>
      </div>

      <div className="okr-wz-stepblock">
        <div className="okr-wz-section">
          <p className="okr-wz-step-eyebrow">STEP1 - Backward Looking</p>
          <p className="okr-wz-question">{L('context.sourcesTitle')}</p>
          <p className="okr-wz-desc">{L('context.sourcesDesc')}</p>
        </div>
        <div
          className={`okr-ctx-dropzone${dragOver ? ' is-dragover' : ''}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer?.files); }}
          role="button"
          aria-label={L('context.uploadAria')}
        >
          <span className="okr-ctx-dropzone-icon" aria-hidden>
            <UploadCloudGlyph size={20} strokeWidth={1.67} />
          </span>
          <div className="okr-ctx-dropzone-texts">
            <p className="okr-ctx-dropzone-action">
              <b>{L('context.uploadClick')}</b>
              <svg className="okr-ctx-dropzone-ext" viewBox="0 0 12 12" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 2H2.5A1.5 1.5 0 0 0 1 3.5v6A1.5 1.5 0 0 0 2.5 11h6A1.5 1.5 0 0 0 10 9.5V7M7 1h4v4M11 1 5.5 6.5" />
              </svg>
              <span className="okr-ctx-dropzone-or">{L('context.uploadOr')}</span>
            </p>
            <p className="okr-ctx-dropzone-hint">{dropzoneHint ?? 'SVG, PNG, JPG, DOC, PDF 등'}</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            multiple
            hidden
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
          />
        </div>
      </div>

      <div className="okr-wz-vision">
        <div className="okr-wz-vision-head">
          <div className="okr-wz-section">
            <p className="okr-wz-vision-title">{L('context.analysisTitle')}</p>
            <p className="okr-wz-desc">{L('context.analysisDesc')}</p>
          </div>
          <button
            type="button"
            className="okr-wz-ai-btn"
            data-testid="okr-ctx-modal-analyze"
            disabled={analyzeDisabled}
            title={analyzeDisabledReason || undefined}
            onClick={() => onAnalyze?.()}
          >
            {analysis ? AL.rerun : AL.run}
          </button>
        </div>
        {analysisNotice}
        <div className="okr-wz-vision-card">
          {analyzing ? (
            <p className="okr-wz-desc" data-testid="okr-ctx-modal-analyzing">{AL.running}</p>
          ) : analyzeFailed ? (
            <p className="okr-wz-desc" role="alert">
              {AL.failed}{' '}
              {onAnalyze && !analyzeDisabledReason && (
                <button type="button" className="okr-wz-ai-btn" onClick={() => onAnalyze()}>{AL.retry}</button>
              )}
            </p>
          ) : null}
          {!analyzing && analysis ? (
            <OkrContextAnalysisResult
              analysis={analysis}
              onConfirm={onConfirmAnalysis}
              confirming={confirmingAnalysis}
              labels={AL.result}
            />
          ) : !analyzing && !analyzeFailed ? (
            <div className="okr-wz-vision-box" />
          ) : null}
        </div>
      </div>
    </ModalShell>
  );
}
