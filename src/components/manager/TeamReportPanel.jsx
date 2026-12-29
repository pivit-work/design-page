import SegmentedControl from '../shared/SegmentedControl.jsx';
import StepNavButton, { StepNav } from '../shared/StepNav.jsx';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import { BlockView, ReportAlerts, ReportProgress, ReportSections } from './ReportBlocks.jsx';
import ReportUnitNav from './ReportUnitNav.jsx';

/**
 * TeamReportPanel — 매니저 «리포트» 탭 본문 (pivit-work PW-1150 · 매니저 정책서 §7A).
 *
 * 디자이너 원본이 없어 새 모양을 짓지 않고 디자이너 화면 값을 그대로 이어 붙였다(design-review):
 *  - 종류 고르기 `SegmentedControl`(stesslee 724c11b5) · 기간 ‹ › `StepNav`(팀 타임라인 «‹ 오늘 ›» 값)
 *  - 본문: 타임라인 주간 리포트 `TimelineWeeklyView` 의 `.tl-weekly-*`(stesslee 005d80ab) — 카드 · 제목 · 날짜 줄 · 구역 ·
 *    OKR 줄 · 태그 막대 · 상자 · 추천 목록 · 빈 상태. 숫자 칸은 기간 리포트 `.report-mrow-stat`
 *  - AI 실행 `MemberAiButton`(1on1) · 보조 `Button secondary` · 딱지 `StatusBadge`
 * 글은 모두 소비처가 언어에 맞춰 넘긴다. 이 부품은 세지도 거르지도 않는다 — 받은 칸을 그리기만 한다.
 *
 * Props:
 *   kinds        [{ value, label }] · kind · onKindChange · kindAriaLabel
 *   period       { label, prevLabel, nextLabel, onPrev, onNext, nextDisabled }
 *   state        'loading' | 'failed' | 'empty' | 'report'
 *   empty        { message, messageRole?, action?: { label, aiWord?, pending, onClick }, notices?: [{ text, role }], csvLabel? }   (state 'empty' · csvLabel 이면 꺼진 [CSV])
 *                `empty.name` 메시지 위 조직 이름 · `empty.link` { label, onClick } 메시지 아래 보조 버튼([내 조직으로]) (pivit-work PW-4171)
 *   failed       { message, retryLabel, onRetry }                                                         (state 'failed')
 *   report       { title, meta: string[], conditions?: { title, lines }, sections: Section[],
 *                  actions: { csvLabel, onCsv, regenerate?: { label, pending, onClick } }, notices?: [{ text, role }] (버튼 아래), headNotices?: [{ text, role }] (제목 아래 — 다시 그려져 맨 위에서 볼 때) }
 *                `report.translate` { action, notice } — AI 글 [번역] (pivit-work PW-4033). `action` 은 제목 줄 오른쪽 끝,
 *                `notice` 는 머리 맨 아래. 번역문은 앱이 sections 의 글을 바꿔 넘긴다. 주지 않으면 종전 그대로
 *                `empty.action` · `regenerate` 가 없으면 AI 버튼을 그리지 않는다 — 회사 대표가 조직장이 아닐 때 (pivit-work PW-3583)
 *                `report.done` 버튼 줄 왼쪽의 끝났다는 글(«보고서를 만들었습니다.» · pivit-work PW-4171)
 *   unitNav      `ReportUnitNav` 의 { path, units } — 종류 · 기간 줄과 본문 사이 (pivit-work PW-4171). 없으면 종전 그대로
 *   `empty.progress` · `report.progress` { text, percent, note? } — 만드는 동안의 막대와 글 (pivit-work PW-4273)
 *   `report.brief` true 면 머리 · 결론 · 요약 줄이 한 화면에 오게 머리 위아래 빈칸을 줄인다 (pivit-work PW-4288). 함께 쓰는 자리:
 *     `report.bar` 카드 위에 따라다니는 줄(고치는 동안) · `report.barNote` 그 아래 한 줄 · `report.tools` 카드 오른쪽 위(버전 · 수정) · `report.top` 머리 바로 아래 알림 줄 ·
 *     `report.summary` 결론 · `report.body` 결론 아래 본문(주면 sections 대신 그린다). `report.actions` 가 없으면 버튼 줄을 그리지 않는다
 *   `empty.lines` string[] — 버튼 위 안내 글 · `empty.choices` [{ key, label, primary?, onClick }] — 버튼 자리에 고르는 버튼들 (pivit-work PW-4288)
 *   `report.alerts` string[] — 보고서 맨 위에서 알리는 줄 (pivit-work PW-4273)
 *   customSlot   있으면 종류 줄 아래에 하위 조직 · 본문 대신 이것을 그린다 — «맞춤» (pivit-work PW-4273)
 *   noticeSlot   AI 소진 안내처럼 소비처가 그리는 알림 — 버튼 바로 아래
 *   Section      { key, title, note?, ai?: string, testId?, blocks: Block[] }
 *   Block        { type: 'text', text, help?, role? }
 *                { type: 'okr', rows: [{ key, label, value: number|null, valueText, delta?: { text, tone: 'up'|'down' }, note? }] }
 *                { type: 'rows', rows: [{ key, label, value?, trend?: { text, tone: 'up'|'down' }, badges?: [{ text, tone }], sub?: (string | { text, points: string[] })[] }] }
 *                  sub 줄이 { text, points } 면 그 줄 아래 points 를 한 단계 들여 점 목록으로(업무 줄 아래 숫자 줄 · pivit-work PW-3738)
 *                { type: 'tags', rows: [{ key, label, countText, ratio }] }
 *                { type: 'box', title, lines: string[] }
 *                { type: 'stats', items: [{ key, label, value, note }] }
 *                { type: 'list', ordered?: boolean, items: string[] }
 *                { type: 'chart', ariaLabel, xLabels: string[], series: [{ key, label, points: (number|null)[] }] }
 */
function Notices({ notices }) {
  return (notices ?? []).map((n, i) => (
    <p key={i} className="mgr-report-help" role={n.role}>{n.text}</p>
  ));
}

export default function TeamReportPanel({
  kinds = [],
  kind,
  onKindChange,
  kindAriaLabel,
  period,
  state,
  empty,
  failed,
  report,
  noticeSlot,
  unitNav,
  customSlot,
  baseUrl = '',
}) {
  let body = null;
  if (state === 'loading') {
    body = <div className="tl-weekly-empty" aria-busy="true" />;
  } else if (state === 'failed' && failed) {
    body = (
      <div className="tl-weekly-empty">
        <p className="tl-weekly-empty-text is-alert" role="alert">{failed.message}</p>
        <Button variant="secondary" size="md" onClick={failed.onRetry}>{failed.retryLabel}</Button>
      </div>
    );
  } else if (state === 'empty' && empty) {
    body = (
      <div className="tl-weekly-empty">
        {empty.name && <p className="mgr-report-help">{empty.name}</p>}
        {empty.message && <p className={`tl-weekly-empty-text${empty.messageRole === 'alert' ? ' is-alert' : ''}`} role={empty.messageRole}>{empty.message}</p>}
        {empty.progress && <ReportProgress progress={empty.progress} />}
        {empty.lines?.length > 0 && <p className="mgr-report-help">{empty.lines.join(' ')}</p>}
        {empty.choices && (
          <Stack direction="row" gap="md">
            {empty.choices.map((c) => (
              <Button key={c.key} variant={c.primary ? 'primary' : 'secondary'} size="md" onClick={c.onClick}>{c.label}</Button>
            ))}
          </Stack>
        )}
        {empty.link && <Button variant="secondary" size="md" onClick={empty.link.onClick}>{empty.link.label}</Button>}
        {empty.action && (
          <MemberAiButton
            label={empty.action.label}
            aiWord={empty.action.aiWord}
            pending={empty.action.pending}
            onClick={empty.action.onClick}
            baseUrl={baseUrl}
            testId="team-report-generate"
          />
        )}
        {noticeSlot}
        <Notices notices={empty.notices} />
        {/* 미생성이면 [CSV 다운로드] 는 보이되 꺼져 있다(정책서 §7A-5 «버튼 비활성»). */}
        {empty.csvLabel && (
          <div className="mgr-report-actions">
            <Button variant="secondary" size="md" disabled>{empty.csvLabel}</Button>
          </div>
        )}
      </div>
    );
  } else if (state === 'report' && report) {
    const told = (
      <>
        <ReportAlerts alerts={report.alerts} />
        {report.conditions && (
          <section className="tl-weekly-section" data-testid="team-report-conditions">
            <BlockView block={{ type: 'box', title: report.conditions.title, lines: report.conditions.lines }} />
          </section>
        )}
      </>
    );
    body = (
      <div className={`tl-weekly-card-inner${report.brief ? ' is-brief' : ''}`} data-testid="team-report">
        {report.tools && <div className="mgr-report-tools">{report.tools}</div>}
        <div className="tl-weekly-intro">
          <header className="tl-weekly-report-head">
            {report.translate?.action ? (
              <Stack direction="row" gap="md">
                <h2 className="tl-weekly-report-title">{report.title}</h2>
                {report.translate.action}
              </Stack>
            ) : (
              <h2 className="tl-weekly-report-title">{report.title}</h2>
            )}
            <div className="tl-weekly-report-meta">
              {report.meta.map((m, i) => (
                <span key={i} className="mgr-report-meta">
                  {i > 0 && <span className="tl-weekly-meta-sep">·</span>}
                  <span className="tl-weekly-meta-item">{m}</span>
                </span>
              ))}
            </div>
            {report.translate?.notice}
            <Notices notices={report.headNotices} />
          </header>
          {report.top}
          {report.brief && told}
          {report.summary}
        </div>
        {!report.brief && told}
        {report.body ?? <ReportSections sections={report.sections} />}
        {report.actions && <div className="mgr-report-actions">
          {report.done && <span className="mgr-report-done" role="status">{report.done}</span>}
          <Button variant="secondary" size="md" onClick={report.actions.onCsv}>{report.actions.csvLabel}</Button>
          {report.actions.regenerate && (
            <MemberAiButton
              label={report.actions.regenerate.label}
              aiWord={report.actions.regenerate.aiWord}
              pending={report.actions.regenerate.pending}
              onClick={report.actions.regenerate.onClick}
              baseUrl={baseUrl}
              testId="team-report-generate"
            />
          )}
        </div>}
        <div className="mgr-report-notices">
          {report.progress && <ReportProgress progress={report.progress} />}
          {noticeSlot}
          <Notices notices={report.notices} />
        </div>
      </div>
    );
  }

  return (
    <section className="mgr-report">
      <div className="mgr-report-bar">
        <SegmentedControl items={kinds} value={kind} onChange={onKindChange} ariaLabel={kindAriaLabel} />
        {period && (
          <StepNav>
            <StepNavButton direction="prev" aria-label={period.prevLabel} onClick={period.onPrev} baseUrl={baseUrl} />
            <StepNavButton static data-testid="team-report-period">{period.label}</StepNavButton>
            <StepNavButton
              direction="next"
              aria-label={period.nextLabel}
              onClick={period.onNext}
              disabled={period.nextDisabled}
              baseUrl={baseUrl}
            />
          </StepNav>
        )}
      </div>
      {customSlot ?? (
        <>
          <ReportUnitNav {...unitNav} />
          {state === 'report' && report?.bar && <div className="mgr-report-editbar">{report.bar}</div>}
          {state === 'report' && report?.barNote && <div className="mgr-report-barnote">{report.barNote}</div>}
          <div className="tl-weekly">
            <article className="tl-weekly-card">{body}</article>
          </div>
        </>
      )}
    </section>
  );
}
