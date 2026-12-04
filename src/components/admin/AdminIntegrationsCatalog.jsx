import { useState } from 'react';
import DpStatusBadge from '../shared/StatusBadge.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import Switch from '../shared/Switch.jsx';
import Chip from '../shared/Chip.jsx';
import TextInput from '../shared/TextInput.jsx';
import TextArea from '../shared/TextArea.jsx';
import assetUrl from '../shared/assetUrl.js';
import { ArrowRightGlyph, InfoGlyph, LockGlyph, SettingsGlyph } from '../shared/lineIcons.jsx';
import { FormModal, NoticeLines, Panel } from '../frames/index.js';
import { DescLines, IntgBand } from './adminIntegrationsParts.jsx';
import { sentences } from './adminIntegrationsText.js';
import { resolveKoreanParticles } from '../shared/koreanParticle.js';
import Button from '../shared/Button.jsx';


/**
 * 연동 화면의 «툴 카탈로그»·«연동 요청» 조각 (screen-integrations.policy §2-6~§2-10 · W73).
 *
 * - AdminCatalogPanel  — 「어드민 관리」 탭: 카탈로그 표(세 묶음) + 구성원 연동 요청 큐
 * - InactiveToolsArea  — 「앱 연동」 탭 하단: 어드민이 꺼 둔 수집 툴(«어드민 활성화 필요»)
 * - RequestBanner      — 「앱 연동」 탭 하단: «원하는 툴이 없으신가요?» + 요청 창 열기
 * - RequestToolModal   — 요청 창(툴 이름 2자·용도 5자·요청자 이메일 읽기 전용)
 *
 * 데이터·저장은 호스트가 한다. 이 파일이 가진 상태는 «끌 때 확인 창»과 요청 창의 입력뿐이다.
 * 카탈로그 행: `{ id, name, logo?, categoryLabel, group: 'tool'|'send'|'hr'|'workflow', status, allowPersonal,
 *   companyOnly, required, personalLinkCount }`
 * 요청 행: `{ id, toolName, purpose, requesterName, email, dateLabel, status }`
 */


function fmt(tpl, vars) {
  return resolveKoreanParticles(String(tpl ?? '').replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? '')));
}

/* 넷째 묶음 «워크플로우 기록»(구글 시트 · MS 엑셀 · pivit-work PW-3207 · 연동 정책 §2-10) */
const GROUP_ORDER = ['tool', 'send', 'hr', 'workflow'];
/* 요청 상태 딱지 — 대기 파랑 · 검토 중 주황 · 승인됨 초록 · 반려됨 빨강(PW-3126 · 대기가 초록이면 승인된 것처럼 보인다) */
const REQUEST_TONE = { pending: 'info', reviewing: 'warning', approved: 'success', rejected: 'danger' };

/* 요청 창 글자 수 — 서버 입력 한도(input-limits `toolRequestName`·`toolRequestPurpose`)와 같은 값 */
const TOOL_NAME_MIN = 2;
const TOOL_NAME_MAX = 100;
const PURPOSE_MIN = 5;
const PURPOSE_MAX = 2000;

/* 툴 로고 — 앱에 로고가 있는 연동은 로고, 아직 없는 연동은 공용 선 아이콘 */
function ToolLogo({ tool, baseUrl }) {
  return (
    <span className="intg-app-logo intg-catalog-logo">
      {tool.logo
        ? <img src={assetUrl(baseUrl, tool.logo)} alt="" loading="lazy" />
        : <SettingsGlyph size={16} />}
    </span>
  );
}

/* ── 어드민 관리 탭 ─────────────────────────────────────────────────── */

export function AdminCatalogPanel({
  catalog = [],
  catalogState = 'ready',
  requests = [],
  requestsState = 'ready',
  busyToolIds = [],
  busyRequestIds = [],
  labels,
  baseUrl = '',
  onToggleToolStatus = () => {},
  onTogglePersonal = () => {},
  onRequestAction = () => {},
  onRetryCatalog,
  onRetryRequests,
  /** pivit-work PW-3286 — 읽기만(«접근 권한» 보기). 참이면 [활성화] · [비활성화] 칸 · [승인] · [거절]을 그리지 않고 개인 연동 토글을 잠근다. */
  readOnly = false,
}) {
  const L = labels.catalog;
  const R = labels.requests;
  // 끄는 쪽만 확인을 거친다(§2-9·§11). N = 0 이면 확인 없이 바로 (정본 규칙 «N 이 0건이면 확인 창 없이»).
  const [offConfirm, setOffConfirm] = useState(null); // { kind: 'status'|'personal', tool }

  const askStatus = (tool) => {
    const turningOff = tool.status === 'active';
    // 개인 연결이 0건이어도 끝줄이 있으면 띄운다 — 회의실 불러오기 연결이 있는 Google Calendar 등(policy §4-E-3 ② · pivit-work PW-3126).
    const offLines = tool.offLines ?? [];
    if (turningOff && ((tool.personalLinkCount || 0) > 0 || offLines.length > 0)) { setOffConfirm({ kind: 'status', tool }); return; }
    onToggleToolStatus(tool.id, turningOff ? 'inactive' : 'active');
  };
  const askPersonal = (tool, next) => {
    if (!next && (tool.personalLinkCount || 0) > 0) { setOffConfirm({ kind: 'personal', tool }); return; }
    onTogglePersonal(tool.id, next);
  };
  // 호스트가 Promise 를 돌려주면 답을 기다리는 동안 창을 잠그고, 거절(false · 예외)이면 창을 남겨 [취소]로 닫게 한다.
  // 답 전에 닫으면 거절 알림 뒤 «내리지 않았다»가 창 없이 토글로만 남는다(pivit-work PW-3207 · PW-3126 확인 19).
  const [offBusy, setOffBusy] = useState(false);
  const confirmOff = async () => {
    if (offBusy) return;
    const { kind, tool } = offConfirm;
    const res = kind === 'status' ? onToggleToolStatus(tool.id, 'inactive') : onTogglePersonal(tool.id, false);
    if (!res || typeof res.then !== 'function') { setOffConfirm(null); return; }
    setOffBusy(true);
    let ok = false;
    try { ok = (await res) !== false; } catch { ok = false; }
    setOffBusy(false);
    if (ok) setOffConfirm(null);
  };

  const requiredOff = catalog.some((t) => t.required && t.status !== 'active');
  const openCount = requests.filter((r) => r.status === 'pending' || r.status === 'reviewing').length;

  return (
    <div className="intg-admin-tab" data-testid="intg-admin-tab">
      <Panel title={L.title} testId="intg-catalog">
        <NoticeLines tone="muted" lines={sentences(L.description)} />
        {requiredOff && (
          <IntgBand tone="warning" lines={sentences(L.requiredOff)} testId="intg-catalog-required-off" />
        )}
        {catalogState === 'loading' && <div className="intg-empty">{L.loading}</div>}
        {catalogState === 'error' && (
          <div className="intg-empty" data-testid="intg-catalog-error">
            {L.loadFailed}
            {onRetryCatalog && (
              <Button variant="secondary" size="sm" className="intg-btn" onClick={onRetryCatalog}>
                {L.retry}
              </Button>
            )}
          </div>
        )}
        {catalogState === 'ready' && (
          // 표 모양은 공용 표 틀과 같은 `ol-table` + `dp-frame-table`(칸 이름 색 · 칸 여백이 CSS 실린 순서로 흐려지지 않게 · PW-3345).
          // 묶음 머리 줄(세 묶음)은 표 틀이 못 담아 명단 표를 그대로 쓴다(PW-3126 카드 메모).
          <RosterTable tableClassName="ol-table dp-frame-table intg-catalog-table" testId="intg-catalog-table">
            <RosterTable.Head>
              <RosterTable.HeadCell>{L.columns.tool}</RosterTable.HeadCell>
              <RosterTable.HeadCell>{L.columns.category}</RosterTable.HeadCell>
              <RosterTable.HeadCell>{L.columns.status}</RosterTable.HeadCell>
              <RosterTable.HeadCell>{L.columns.personal}</RosterTable.HeadCell>
              {!readOnly && <RosterTable.HeadCell>{L.columns.action}</RosterTable.HeadCell>}
            </RosterTable.Head>
            <RosterTable.Body>
              {GROUP_ORDER.flatMap((g) => {
                const rows = catalog.filter((t) => t.group === g);
                // 빈 묶음 헤더는 그리지 않는다(§11 «어떤 묶음에 항목이 0건»)
                if (rows.length === 0) return [];
                return [
                  <RosterTable.GroupRow key={`g-${g}`} colSpan={readOnly ? 4 : 5} data-testid={`intg-catalog-group-${g}`}>
                    <span className="intg-catalog-group">{L.groups[g].label}</span>
                    <span className="intg-catalog-group-desc">{L.groups[g].desc}</span>
                  </RosterTable.GroupRow>,
                  ...rows.map((t) => {
                    const active = t.status === 'active';
                    const busy = busyToolIds.includes(t.id);
                    return (
                      <RosterTable.Row key={t.id} data-testid={`intg-catalog-row-${t.id}`} className={active ? '' : 'intg-row-off'}>
                        <RosterTable.Cell>
                          <span className="intg-svc">
                            <ToolLogo tool={t} baseUrl={baseUrl} />
                            {t.name}
                          </span>
                        </RosterTable.Cell>
                        <RosterTable.Cell className="time">{t.categoryLabel}</RosterTable.Cell>
                        <RosterTable.Cell>
                          <DpStatusBadge className="admin-pill" tone={active ? 'success' : 'neutral'}>
                            {active ? L.active : L.inactive}
                          </DpStatusBadge>
                        </RosterTable.Cell>
                        <RosterTable.Cell>
                          {/* 개인 연동은 수집 묶음만. 회사 단위(Jira·GitHub·Slack)·회사 채널은 토글 대신 라벨 — 꺼진 토글은 «켤 수 있다»로 읽힌다.
                              회사 단위 중 구성원이 받지 않기만 고르는 툴(Slack · memberOptOutOnly)은 라벨 끝말이 다르다 (PW-1976) */}
                          {t.group === 'tool' && !t.companyOnly ? (
                            <Switch
                              checked={active && !!t.allowPersonal}
                              disabled={readOnly || !active || busy}
                              label={fmt(L.personalToggle, { name: t.name })}
                              data-testid={`intg-catalog-personal-${t.id}`}
                              onChange={(next) => askPersonal(t, next)}
                            />
                          ) : (
                            // 회사 채널·회사 연결은 개인 연동이 없는 자리라 «— …(해당 없음)» 글을 두지 않고 칸을 비운다(admin-spec §7.1-A · TC-INT-010 · PW-3451).
                            // 같은 칸에서 «회사 연결만»·«해제만 가능» 같은 이름이 정해진 안내는 그대로 둔다.
                            t.companyOnly && t.group !== 'workflow'
                              ? <span className="intg-catalog-muted">{t.memberOptOutOnly ? L.companyOnlyOptOut : L.companyOnly}</span>
                              : null
                          )}
                        </RosterTable.Cell>
                        {!readOnly && <RosterTable.Cell>
                          {/* 켜기 · 끄기 같은 무게 — 주 동작이 없는 표라 모두 흰 보조 버튼(PW-3126) */}
                          <Button
                            variant="secondary"
                            size="sm"
                            className="intg-btn"
                            disabled={busy}
                            data-testid={`intg-catalog-status-${t.id}`}
                            onClick={() => askStatus(t)}
                          >
                            {active ? L.deactivate : L.activate}
                          </Button>
                        </RosterTable.Cell>}
                      </RosterTable.Row>
                    );
                  }),
                ];
              })}
            </RosterTable.Body>
          </RosterTable>
        )}
      </Panel>

      <Panel
        title={openCount > 0 ? `${R.title} · ${fmt(R.pending, { count: openCount })}` : R.title}
        testId="intg-requests"
      >
        <NoticeLines tone="muted" lines={sentences(R.description)} />
        {requestsState === 'loading' && <div className="intg-empty">{L.loading}</div>}
        {requestsState === 'error' && (
          <div className="intg-empty" data-testid="intg-requests-error">
            {R.loadFailed}
            {onRetryRequests && (
              <Button variant="secondary" size="sm" className="intg-btn" onClick={onRetryRequests}>
                {L.retry}
              </Button>
            )}
          </div>
        )}
        {requestsState === 'ready' && (requests.length === 0 ? (
          <div className="intg-empty" data-testid="intg-requests-empty">{R.empty}</div>
        ) : (
          <div className="intg-request-list">
            {requests.map((r) => {
              const open = r.status === 'pending' || r.status === 'reviewing';
              const busy = busyRequestIds.includes(r.id);
              return (
                <div key={r.id} className="intg-logrow" data-testid={`intg-request-${r.id}`}>
                  <div className="intg-request-info">
                    <span className="intg-app-name">{r.toolName}</span>
                    <span className="intg-logrow-desc">{r.purpose} · {r.requesterName} ({r.email})</span>
                    <span className="intg-logrow-date">{r.dateLabel}</span>
                  </div>
                  <span className="intg-request-actions">
                    <DpStatusBadge
                      className="admin-pill"
                      tone={REQUEST_TONE[r.status] ?? 'info'}>
                      {R.status[r.status] ?? R.status.pending}
                    </DpStatusBadge>
                    {open && !readOnly && (
                      <>
                        <Button variant="primary" size="sm" className="intg-btn" disabled={busy}
                          data-testid={`intg-request-approve-${r.id}`} onClick={() => onRequestAction(r.id, 'approved')}>
                          {R.approve}
                        </Button>
                        <Button variant="secondary" size="sm" className="intg-btn" disabled={busy}
                          data-testid={`intg-request-reject-${r.id}`} onClick={() => onRequestAction(r.id, 'rejected')}>
                          {R.reject}
                        </Button>
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </Panel>

      {offConfirm && (
        <ConfirmModal
          testId="intg-catalog-off-confirm"
          title={fmt(offConfirm.kind === 'status' ? L.confirmStatusTitle : L.confirmPersonalTitle, { name: offConfirm.tool.name })}
          body={
            <>
              {(offConfirm.kind !== 'status' || (offConfirm.tool.personalLinkCount || 0) > 0) && (
                <>
                  <NoticeLines lines={sentences(fmt(offConfirm.kind === 'status' ? L.confirmStatusBody : L.confirmPersonalBody, { n: offConfirm.tool.personalLinkCount }))} />
                  <NoticeLines tone="muted" lines={sentences(offConfirm.kind === 'status' ? L.confirmStatusNote : L.confirmPersonalNote)} />
                </>
              )}
              {/* 끝줄 — 소비자가 만든 글(기획서 admin-app.jsx offConfirm.rooms · .sheet) */}
              {offConfirm.kind === 'status' && (offConfirm.tool.offLines ?? []).length > 0 && (
                <NoticeLines tone="muted" lines={offConfirm.tool.offLines} testId="intg-catalog-off-lines" />
              )}
            </>
          }
          confirmLabel={L.confirm}
          cancelLabel={L.cancel}
          busy={offBusy}
          onConfirm={confirmOff}
          onCancel={() => { if (!offBusy) setOffConfirm(null); }}
        />
      )}
    </div>
  );
}

/* ── 앱 연동 탭: 비활성 수집 툴 ─────────────────────────────────────── */

export function InactiveToolsArea({ tools = [], labels, baseUrl = '' }) {
  if (tools.length === 0) return null;
  const L = labels.inactiveTools;
  return (
    <section data-testid="intg-inactive-tools">
      <h2 className="intg-section-title">{L.title}</h2>
      <div className="intg-app-grid">
        {tools.map((t) => (
          <section key={t.id} className="admin-card intg-app-card is-inactive" data-testid={`intg-inactive-${t.id}`}>
            <div className="intg-app-head">
              <ToolLogo tool={t} baseUrl={baseUrl} />
              <div className="intg-app-titles">
                <span className="intg-app-name">{t.name}</span>
              </div>
              <DpStatusBadge className="admin-pill" tone="warning">{L.badge}</DpStatusBadge>
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

/* ── 앱 연동 탭: 개인 연동 칩 (§2-6) ─────────────────────────────────── */

export function PersonalChips({ tools = [], labels }) {
  if (tools.length === 0) return null;
  const L = labels.personalChips;
  return (
    <span className="intg-personal-chips" data-testid="intg-personal-chips" aria-label={L.title}>
      {tools.map((t) => {
        const ok = t.status === 'active' && t.allowPersonal;
        return (
          <Chip
            key={t.id}
            tone={ok || t.status === 'active' ? 'neutral' : 'warning'}
            icon={ok ? null : <LockGlyph size={12} />}
            data-testid={`intg-personal-chip-${t.id}`}
          >
            {t.name}
            {!ok && ` · ${t.status !== 'active' ? L.inactive : L.blocked}`}
          </Chip>
        );
      })}
    </span>
  );
}

/* ── 앱 연동 탭: 요청 배너 + 요청 창 ─────────────────────────────────── */

export function RequestBanner({ labels, onOpen }) {
  const L = labels.requestBanner;
  // «다른 곳으로 가는 길» 안내 — 바탕 없는 흰 줄 · 굵은 첫 줄 + 옅은 설명 · 흰 보조 버튼(PW-3126)
  return (
    <Panel testId="intg-request-banner">
      <div className="intg-line">
        <InfoGlyph size={20} aria-hidden />
        <div className="intg-line-text">
          <NoticeLines lines={[<strong key="t">{L.title}</strong>]} />
          <NoticeLines tone="muted" lines={sentences(L.message)} />
        </div>
        <Button variant="secondary" size="sm" className="intg-btn" data-testid="intg-request-open" onClick={onOpen}>
          {L.button}
          <ArrowRightGlyph size={14} aria-hidden />
        </Button>
      </div>
    </Panel>
  );
}

export function RequestToolModal({ modal, labels, onClose, onSubmit }) {
  const L = labels.requestModal;
  const [toolName, setToolName] = useState('');
  const [purpose, setPurpose] = useState('');
  const valid = toolName.trim().length >= TOOL_NAME_MIN && purpose.trim().length >= PURPOSE_MIN;
  const submitting = !!modal.submitting;
  // 공용 입력 창 틀(FormModal · 칸 이름 18/28 굵게 · 입력칸 40 · PW-3126). 설명 두 문장은 줄을 나눈다.
  return (
    <FormModal
      title={L.title}
      description={<DescLines text={L.description} />}
      titleId="intg-request-title"
      closeLabel={L.close}
      cancelLabel={L.cancel}
      submitLabel={submitting ? L.submitting : L.submit}
      canSubmit={valid && !submitting}
      busy={submitting}
      onClose={onClose}
      onSubmit={() => valid && onSubmit({ toolName: toolName.trim(), purpose: purpose.trim() })}
      testId="intg-request-modal"
    >
      <FormModal.Field label={L.toolName} required hint={L.toolNameHint}>
        <TextInput
          id="intg-request-tool"
          aria-label={L.toolName}
          value={toolName}
          placeholder={L.toolNamePlaceholder}
          maxLength={TOOL_NAME_MAX}
          data-testid="intg-request-tool"
          onChange={(e) => setToolName(e.target.value)}
        />
      </FormModal.Field>
      <FormModal.Field label={L.purpose} required hint={L.purposeHint}>
        <TextArea
          id="intg-request-purpose"
          aria-label={L.purpose}
          rows={3}
          value={purpose}
          placeholder={L.purposePlaceholder}
          maxLength={PURPOSE_MAX}
          data-testid="intg-request-purpose"
          onChange={(e) => setPurpose(e.target.value)}
        />
      </FormModal.Field>
      <FormModal.Field label={L.email}>
        <TextInput id="intg-request-email" aria-label={L.email} value={modal.email ?? ''} readOnly data-testid="intg-request-email" />
      </FormModal.Field>
      {modal.error && <IntgBand tone="error" role="alert" lines={sentences(modal.error)} testId="intg-request-error" />}
    </FormModal>
  );
}
