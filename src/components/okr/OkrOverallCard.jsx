import OkrProgressBar from './OkrProgressBar.jsx';
import { useOkrLabels } from './okr-labels.jsx';

/**
 * OkrOverallCard — 전체달성률 요약 카드 (큰 % + 풀폭 진행바 + 상태 뱃지).
 *
 * 상태(status.tone)가 카드 색을 정한다(Figma 17999:46726 · 2026-12-11 개정): error = 빨강 바탕·테두리·숫자,
 * warning = 노랑, success = 초록, neutral = 회색(아직 시작하지 않은 분기 · pivit-work PW-4298). 진행바도 같은 색을 따른다. 상태가 없으면 종전대로 흰 카드 + 빨간 막대.
 */
const TONES = ['error', 'warning', 'success', 'neutral'];

export default function OkrOverallCard({ percent, status }) {
  const L = useOkrLabels();
  const tone = TONES.includes(status?.tone) ? status.tone : null;
  return (
    <div className={`okr-p-overall${tone ? ` is-${tone}` : ''}`}>
      <div className="okr-p-overall-head">
        <span className="okr-p-overall-label">{L('board.overall')}</span>
        {status && <span className={`okr-status-badge is-${status.tone}`}>{status.label}</span>}
      </div>
      <p className="okr-p-overall-percent">{percent}%</p>
      <OkrProgressBar percent={percent} variant={tone ?? 'error'} />
    </div>
  );
}
