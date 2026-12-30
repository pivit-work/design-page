import Button from '../shared/Button.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import { ArrowDownGlyph, ArrowUpGlyph } from '../shared/lineIcons.jsx';
import { ReportAlerts, ReportProgress, ReportSections } from './ReportBlocks.jsx';

/**
 * 매니저 «리포트» 탭의 «맞춤» — 고르는 칸과 결과 자리의 틀 (pivit-work PW-4273 · 매니저 정책서 §7A-12 ⑥).
 *
 * 디자이너 원본이 없어 디자이너 화면 값을 그대로 이어 붙였다(design-review):
 *  - 흰 판 · 양식 카드: 하위 조직 카드 `.mgr-unit-card`(리소스 `.rsx-member` — 흰 바탕 · 모서리 16)
 *  - 결과: 타임라인 주간 리포트 카드 `.tl-weekly-card` · 빈 자리 `.tl-weekly-empty`
 * 입력칸은 앱이 공용 부품(`TextInput` · `Chip` · `SegmentedControl` · `DateInput`)으로 넣는다. 글은 모두 앱이 넘긴다.
 */
export function CustomReportLayout({ forms, panel, children }) {
  return (
    <div className="mgr-custom" data-testid="custom-report">
      {forms}
      <div className="mgr-custom-cols">
        <div className="mgr-custom-panel">{panel}</div>
        <div className="mgr-custom-result">{children}</div>
      </div>
    </div>
  );
}

/**
 * 골라 여는 카드 줄 — 내 양식 · 만든 리포트. items [{ key, name, note, selected, onClick, tools? }]
 * `tools`(그 줄의 버튼 · 되묻기)가 있는 목록은 카드를 한 줄에 하나씩 펴고 오른쪽 끝에 놓는다 (pivit-work PW-4286).
 */
export function ReportPickCards({ label, items }) {
  const asRows = items.some((x) => x.tools);
  const card = (x) => (
    <Button
      key={x.key}
      className={`mgr-custom-card${x.selected ? ' is-selected' : ''}`}
      aria-pressed={x.selected}
      onClick={x.onClick}
    >
      <span className="mgr-custom-card-name">{x.name}</span>
      <span className="mgr-custom-card-note">{x.note}</span>
    </Button>
  );
  return (
    <div className={`mgr-custom-cards${asRows ? ' is-rows' : ''}`} role="group" aria-label={label}>
      {items.map((x) =>
        asRows ? (
          <div key={x.key} className={`mgr-custom-card-row${x.selected ? ' is-selected' : ''}`}>
            {card(x)}
            {x.tools}
          </div>
        ) : (
          card(x)
        ),
      )}
    </div>
  );
}

/** 글 한 줄과 그 옆 버튼 — 되묻기 · 실패 · 알림. `boxed` 는 흰 판 위에 놓인 줄. */
export function ReportLine({ role, boxed = false, end = false, children, testId }) {
  return (
    <div className={`mgr-custom-line${boxed ? ' is-boxed' : ''}${end ? ' is-end' : ''}`} role={role} data-testid={testId}>
      {children}
    </div>
  );
}

/** 안내 줄에서 남는 폭을 다 쓰는 글 — 버튼을 오른쪽 끝으로 민다. */
export function ReportLineText({ role, children }) {
  return <span className="my-report-grow" role={role}>{children}</span>;
}

/** 고르는 칸 하나 — 이름 · 칸 · 아래 안내. `scroll` 은 많은 항목(팀원 수백 명)을 칸 안에서 넘긴다. */
export function ReportField({ label, action, hints = [], scroll = false, children }) {
  return (
    <div className="mgr-custom-field" role="group" aria-label={label}>
      <div className="mgr-custom-field-head">
        <span>{label}</span>
        {action && <Button className="mgr-report-link" onClick={action.onClick}>{action.label}</Button>}
      </div>
      <div className={scroll ? 'mgr-custom-scroll' : undefined}>{children}</div>
      {hints.map((h) => (
        <p key={h} className="mgr-report-help">{h}</p>
      ))}
    </div>
  );
}

function MoveButton({ up, label, disabled, onClick }) {
  return (
    <Button variant="ghost" size="sm" aria-label={label} disabled={disabled} onClick={onClick}>
      {up ? <ArrowUpGlyph /> : <ArrowDownGlyph />}
    </Button>
  );
}

/** 담을 항목과 순서. items [{ key, label, checked, locked?(끌 수 없음), onToggle, up, down: { label, disabled, onClick }, remove?: { text, label, onClick } }] */
export function ReportOrderList({ items }) {
  return (
    <ul className="mgr-custom-order">
      {items.map((x) => (
        <li key={x.key}>
          <span className="mgr-custom-order-name">
            <Checkbox checked={x.checked} onChange={(e) => x.onToggle(e.target.checked)} label={x.label} disabled={x.locked} />
          </span>
          {x.remove && (
            <Button className="mgr-report-link" aria-label={x.remove.label} onClick={x.remove.onClick}>{x.remove.text}</Button>
          )}
          <MoveButton up {...x.up} />
          <MoveButton {...x.down} />
        </li>
      ))}
    </ul>
  );
}

/**
 * 결과 자리.
 *   report  { title, meta: string[], alerts?, sections, tools?, top?, bar? } — 만든 리포트. tools 는 오른쪽 위(버전 · 수정),
 *           top 은 머리 아래 알림 줄, bar 는 고치는 동안 위에 따라다니는 줄 (pivit-work PW-4288)
 *   plan    { title, items: string[], note } — 만들기 전 «이 순서로 만듭니다»
 *   message { lines: string[], role } — 담을 기록 없음 · 실패
 *   loading 불러오는 중
 *   progress 는 만드는 동안 위에 놓인다. actions 는 가운데 놓일 버튼
 */
export function CustomReportResult({ report, plan, message, progress, loading, actions }) {
  let body;
  if (report) {
    body = (
      <div className="tl-weekly-card-inner" data-testid="custom-report-made">
        {report.tools && <div className="mgr-report-tools">{report.tools}</div>}
        <div className="tl-weekly-intro">
          <header className="tl-weekly-report-head">
            <h2 className="tl-weekly-report-title">{report.title}</h2>
            <div className="tl-weekly-report-meta">
              {report.meta.map((m, i) => (
                <span key={i} className="mgr-report-meta">
                  <span className="tl-weekly-meta-item">{m}</span>
                  {i < report.meta.length - 1 && <span className="tl-weekly-meta-sep">·</span>}
                </span>
              ))}
            </div>
          </header>
          {report.top}
        </div>
        <ReportAlerts alerts={report.alerts} />
        <ReportSections sections={report.sections} />
      </div>
    );
  } else {
    body = (
      <div className="tl-weekly-empty" aria-busy={loading || undefined}>
        {progress && <ReportProgress progress={progress} />}
        {!progress && plan && (
          <>
            <p className="tl-weekly-empty-text is-alert">{plan.title}</p>
            <ol className="mgr-custom-plan">
              {plan.items.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ol>
            <p className="mgr-report-help">{plan.note}</p>
          </>
        )}
        {message && (
          <div role={message.role}>
            {message.lines.map((l) => (
              <p key={l} className="tl-weekly-empty-text is-alert">{l}</p>
            ))}
          </div>
        )}
        {actions}
      </div>
    );
  }
  return (
    <>
      {report?.bar && <div className="mgr-report-editbar">{report.bar}</div>}
      <div className="tl-weekly">
        <article className="tl-weekly-card">{body}</article>
      </div>
    </>
  );
}
