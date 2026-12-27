import Button from '../shared/Button.jsx';

/**
 * 팀원 준비 화면 바닥의 녹음 동의 한 줄 — «녹음에 동의함 · {날짜}» 와 «내 설정에서 바꾸기» (pivit-work PW-4300 · 1on1 policy §11.3.10).
 *
 * 1on1 마다 고르던 «녹음 안내» 칸(PW-2594)을 대신한다. 자리(`ono-rec-consent-slot`)와 글(칸 보조 글 + 그 끝 글자 버튼)은 그 칸의 것 그대로다.
 *
 * @param {object}   props
 * @param {string}   props.text
 * @param {string}   props.changeLabel
 * @param {Function} props.onChange
 */
export default function MemberRecordingConsentPrep({ text, changeLabel, onChange }) {
  return (
    <div className="ono-start-section ono-rec-consent-slot" data-testid="ono-my-recording-consent">
      <p className="ono-my-field-aux ono-rec-consent-line">
        {text}{' '}
        <Button className="ono-team-empty-action" onClick={onChange} data-testid="ono-my-recording-consent-change">
          {changeLabel}
        </Button>
      </p>
    </div>
  );
}
