import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import { NoteText } from '../shared/SharedText.jsx';
import Select from '../shared/Select.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import TextArea from '../shared/TextArea.jsx';
import TextInput from '../shared/TextInput.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';

/**
 * 개인 리포트를 고치는 칸들 (pivit-work PW-4286 · 개인 리포트 정책서 §5 · §6). 글은 모두 앱이 넘긴다.
 * 노란 제안 · 초록 적용은 평가 AI 초안(`.evm-ai-draft-pending` · `.evm-textarea.is-ai-confirmed`)과 같은 토큰이다 (design-review).
 */

/** AI 제안 한 줄. suggestion { text, label, applyLabel, dropLabel, onApply, onDrop } */
export function ReportSuggestion({ suggestion: s }) {
  return (
    <div className="my-report-suggestion" role="group" aria-label={s.label}>
      <span>{s.text}</span>
      <Button variant="secondary" size="sm" onClick={s.onApply}>{s.applyLabel}</Button>
      <Button variant="ghost" size="sm" onClick={s.onDrop}>{s.dropLabel}</Button>
    </div>
  );
}

/** 글 칸 하나와 그 아래 제안. `rows` 를 주면 여러 줄 칸, `counter` 는 글자 수 */
export function ReportEditField({ label, value, onChange, maxLength, placeholder, rows, applied = false, suggestion, counter, autoFocus }) {
  const Control = rows ? TextArea : TextInput;
  return (
    <div className="my-report-field">
      <div className={applied ? 'my-report-applied' : undefined}>
        <Control autoFocus={autoFocus} aria-label={label} value={value} rows={rows} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      </div>
      {suggestion && <ReportSuggestion suggestion={suggestion} />}
      {counter && <NoteText>{counter}</NoteText>}
    </div>
  );
}

/**
 * 한 일 하나를 고치는 줄.
 *   state { label, value, options, onChange } · name · detail 은 ReportEditField 의 값
 *   project { label, value, options, groups: [{ label, options }], onChange, note } — 없으면 칸을 그리지 않는다.
 *           목록을 못 불러왔으면 고르는 칸 대신 `text`(지금 이름)와 `message`
 */
export function ReportWorkEditRow({ state, name, detail, project, removeLabel, removeAriaLabel, onRemove, testId }) {
  return (
    <li className="my-report-row" data-testid={testId}>
      <Select aria-label={state.label} value={state.value} options={state.options} onChange={(e) => state.onChange(e.target.value)} />
      <ReportEditField {...name} />
      <Button variant="ghost" size="md" aria-label={removeAriaLabel} onClick={onRemove}>{removeLabel}</Button>
      <div className="my-report-row-sub">
        <ReportEditField {...detail} />
        {project && (
          <div className="my-report-row-project">
            <span>{project.label}</span>
            {project.text !== undefined ? <b>{project.text}</b> : <Select aria-label={project.label} value={project.value} onChange={(e) => project.onChange(e.target.value)}>
              {project.options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
              {(project.groups ?? []).map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </optgroup>
              ))}
            </Select>}
            {project.message && <span role="alert">{project.message}</span>}
            {project.note && <StatusBadge tone="ai">{project.note}</StatusBadge>}
          </div>
        )}
      </div>
    </li>
  );
}

/** 글 한 줄짜리 목록(포커스 · 옛 리포트의 기여)을 고치는 줄 */
export function ReportLineEditRow({ field, removeLabel, removeAriaLabel, onRemove }) {
  return (
    <li className="my-report-row is-line">
      <ReportEditField {...field} />
      <Button variant="ghost" size="md" aria-label={removeAriaLabel} onClick={onRemove}>{removeLabel}</Button>
    </li>
  );
}

/** 고치는 줄 목록. suggestions 는 새로 넣자는 제안, add 는 «+ 한 일 넣기» */
export function ReportEditList({ children, suggestions = [], add }) {
  return (
    <>
      <ul className="my-report-rows">{children}</ul>
      {suggestions.map((s) => (
        <ReportSuggestion key={s.key} suggestion={s} />
      ))}
      {add && <Button className="mgr-report-link" disabled={add.disabled} onClick={add.onClick}>{add.label}</Button>}
    </>
  );
}

/**
 * «AI로 고치기» 줄.
 *   examples [{ key, label, onClick }] · waiting { text, applyAllLabel, onApplyAll } 적용하지 않은 제안 · message { role, text }
 *   tools   — [AI로 고치기] 오른쪽 버튼들([취소] · [저장]) (pivit-work PW-4288)
 *   blocked — 체험 AI 를 다 썼을 때 앱이 그리는 안내
 */
export function ReportAiBar({ label, value, onChange, placeholder, maxLength, buttonLabel, pending, disabled, onAsk, examples = [], waiting, message, blocked, tools }) {
  return (
    <div className="mgr-custom-line is-boxed my-report-ai" data-testid="my-report-ai">
      <div className="my-report-ai-row">
        <TextInput
          aria-label={label}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (!isEnterKey(e)) return;
            e.preventDefault();
            if (!pending && !disabled) onAsk();
          }}
        />
        <MemberAiButton label={buttonLabel} aiWord={false} pending={pending} disabled={disabled} onClick={onAsk} />
        {tools}
      </div>
      <Stack direction="row" gap="sm" wrap>
        {examples.map((x) => (
          <Chip key={x.key} disabled={pending || disabled} onClick={x.onClick}>{x.label}</Chip>
        ))}
      </Stack>
      {blocked}
      {waiting && (
        <div className="mgr-custom-line" role="status">
          {waiting.text}
          <Button variant="secondary" size="sm" onClick={waiting.onApplyAll}>{waiting.applyAllLabel}</Button>
        </div>
      )}
      {message && <div className="mgr-custom-line" role={message.role}>{message.text}</div>}
    </div>
  );
}
