import { useEffect, useRef, useState } from 'react';
import DpStatusBadge from '../shared/StatusBadge.jsx';
import Avatar from '../shared/Avatar.jsx';
import Button from '../shared/Button.jsx';
import DateInput from '../shared/DateInput.jsx';
import FormField from '../shared/FormField.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Select from '../shared/Select.jsx';
import TextArea from '../shared/TextArea.jsx';
import TextInput from '../shared/TextInput.jsx';
import { NoteText } from '../shared/SharedText.jsx';
import { CalendarGlyph } from '../shared/lineIcons.jsx';
import { dayInText } from '../shared/displayDay.js';
import Card from './Card.jsx';
import { IconAlert } from './employeesIcons.jsx';
import {
  ADMIN_OFFBOARDING_DEFAULT_LABELS,
  OFFBOARDING_AREAS,
  OFFBOARDING_CHOICE_AREAS as CHOICE_AREAS,
  OFFBOARDING_TYPE_IDS,
  offboardingCanRun,
  lastDayBeforeHire,
  resignationBeforeHire,
  resignationTooOld,
} from './offboardingRules.js';

/** 세부 사유 최대 길이 — 서버(pivit-work `OFFBOARDING_NOTE_MAX`)와 같은 수다 (PW-1693 · 정책 v1.26 §5-I). */
export const OFFBOARDING_NOTE_MAX = 500;

/**
 * AdminOffboardingCanvas — 퇴사 처리(오프보딩) 전체 화면 Pure 컴포넌트 (PW-1081).
 *
 * 기획서 `J. Admin_관리자/admin-app.jsx` 의 `OffboardingScreen` 을 옮겼다. 규칙 정본은
 * `screen-admin-offboarding.policy.md` (v1.8) §3·§4·§5·§5-A·§5-B · 엣지케이스 표.
 *
 * - 목록 행 `⋯ > 비활성화` 가 이 화면으로 **캔버스를 통째로 대체**한다(모달·패널이 아니다 —
 *   되돌릴 수 없는 일을 다른 화면 위에서 처리하면 뒤 화면이 여전히 유효해 보인다).
 * - 이 화면은 처분을 «정하지» 않는다. 여덟 영역 중 고를 수 있는 것은 둘뿐(§4)이고, 나머지에는
 *   컨트롤 자체를 만들지 않는다.
 * - 날짜는 캔버스가 시계를 읽지 않는다 — 조직 시간대의 «오늘»은 앱이 `today` 로 준다.
 *   퇴사일이 오늘이거나 지났으면 즉시 실행, 내일 이후면 «예약»이다(§5-B · 「오늘 ≥ 퇴사일」).
 * - 입력 상태(유형·날짜·선택값·사유·이름)만 안에서 들고, 실행은 `onRun(payload)` 로 넘긴다.
 *   실패는 `error` 로 받아 버튼 위에 그린다 — 입력은 그대로 둔다(§6-A).
 *
 * 스타일은 `admin.css`(카드) + `admin-kit.css`(안내 띠 · `.admin-offb-*`).
 */

function merge(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (provided[k] && typeof provided[k] === 'object' && !Array.isArray(provided[k])) {
      out[k] = merge(base[k] || {}, provided[k]);
    } else if (provided[k] !== undefined) {
      out[k] = provided[k];
    }
  }
  return out;
}

/* 라벨 안의 `{key}` 를 값으로 바꾼다 — 이름·날짜·인원수를 아는 쪽이 여기다. */
function fill(template, vars) {
  return Object.keys(vars).reduce(
    (acc, k) => acc.split(`{${k}}`).join(String(vars[k])),
    String(template ?? ''),
  );
}

function Section({ n, title, desc, children, testId }) {
  return (
    <Card className="admin-offb-section">
      <div className="admin-offb-section-head" data-testid={testId}>
        <div className="admin-offb-section-titlebar">
          <span className="admin-offb-section-num" aria-hidden="true">{n}</span>
          <h2 className="admin-offb-section-title">{title}</h2>
        </div>
        {/* 여러 문장이면 줄로 — 첫 줄 진하게 · 끝 줄 옅게 (PW-2998) */}
        {Array.isArray(desc) ? (
          <div className="admin-offb-section-desc is-split">
            {desc.map((line, i) => (
              <span
                key={i}
                className={i === 0 ? 'is-lead' : i === desc.length - 1 && desc.length > 2 ? 'is-muted' : undefined}
              >
                {line}
              </span>
            ))}
          </div>
        ) : (
          desc && <p className="admin-offb-section-desc">{desc}</p>
        )}
      </div>
      {children}
    </Card>
  );
}

/* `action` — 띠 오른쪽 끝 버튼 하나(PW-2600 «회수하지 않은 자산» [자산 보기]). 안 주면 지금과 같다. */
function Notice({ tone, title, children, testId, role, action }) {
  return (
    <div className={`admin-kit-notice is-${tone}${title ? ' has-title' : ''}`} data-testid={testId} role={role}>
      {tone !== 'neutral' && (
        <span className="admin-kit-notice-icon"><IconAlert size={14} /></span>
      )}
      <div className="admin-kit-notice-text">
        {title && <p className="admin-kit-notice-title">{title}</p>}
        {title ? <p className="admin-kit-notice-desc">{children}</p> : children}
      </div>
      {action}
    </div>
  );
}

/*
 * 글 나누기 (PW-2998 · 커트 11-18 시안) — 안내 글은 기획서 문구 그대로 두고 마침표 자리에서만 줄로 나눈다.
 * 첫 조각은 진하게(lead), 이어지는 것은 보통(text), 고치는 법 · 끝 문장은 옅게(muted). 앱(pivit-work
 * `offboardingLeaveSettlement.ts`)도 같은 규칙으로 «휴가 정산» 안내를 조각으로 넘긴다.
 */
function splitSentences(text) {
  return String(text ?? '').split(/(?<=\.)\s+/).filter(Boolean);
}

/** 조각 한 묶음 — lead · text · muted · items(건별 표: 종류 · 기간 · 일수 · 상태 딱지)
 *  `read` — 옅은 조각이 꼭 읽을 안내라 설명 글 색으로(«지금은 표시된 대로 실행됩니다.» · pivit-work PW-3491).
 *  자리·줄 모양(is-fix)은 그대로 두고 글자색만 바꾼다. */
function SplitBlock({ block, className, testId }) {
  const text = block.text || [];
  const muted = block.muted || [];
  const fix = !block.lead && text.length === 0 && !block.items?.length;
  return (
    <div className={`${className}${fix ? ' is-fix' : ''}${block.read ? ' is-read' : ''}`} data-testid={testId}>
      {block.lead && <span className="admin-offb-split-lead">{block.lead}</span>}
      {text.map((t, i) => <span className="admin-offb-split-text" key={`t${i}`}>{t}</span>)}
      {muted.map((t, i) => <span className="admin-offb-split-muted" key={`m${i}`}>{t}</span>)}
      {block.items?.length > 0 && (
        <div className="admin-offb-split-table">
          {block.items.map((it) => (
            <div className="admin-offb-split-row" key={it.id} data-testid={`offboarding-leave-item-${it.id}`}>
              <span className="admin-offb-split-cell is-name">
                {it.label}
                {/* 앞 공백 — 복사·화면 낭독기에서 «이름 (지금 …)» 로 띄어 읽힌다(보이는 간격은 칸의 gap) */}
                {it.labelSuffix && ' '}
                {it.labelSuffix && (
                  <NoteText as="span" tone="read" data-testid={`offboarding-leave-item-suffix-${it.id}`}>{it.labelSuffix}</NoteText>
                )}
              </span>
              <span className="admin-offb-split-cell is-range">{it.range}</span>
              <span className="admin-offb-split-cell is-days">{it.days}</span>
              <span className="admin-offb-split-cell is-state">
                {it.badges.map((b) => (
                  <DpStatusBadge key={b.text} tone={b.tone} className="admin-pill">{b.text}</DpStatusBadge>
                ))}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** 앰버 경고 — 제목만 주황, 아래 조각은 가는 선으로 나눈 줄 */
function SplitWarn({ title, blocks = [], testId, children }) {
  return (
    <div className="admin-kit-notice is-warn has-title admin-offb-split" data-testid={testId}>
      <span className="admin-kit-notice-icon"><IconAlert size={14} /></span>
      <div className="admin-kit-notice-text">
        <p className="admin-kit-notice-title">{title}</p>
        {blocks.map((b, i) => <SplitBlock key={i} block={b} className="admin-offb-split-line" />)}
        {children}
      </div>
    </div>
  );
}

/* 옛 모양(lines: 문자열 배열)도 받는다 — 줄마다 보통 글 한 조각 */
function blocksOf(n) {
  return n.blocks || (n.lines || []).map((l) => ({ text: [l] }));
}

/* 제목 없는 앰버 — 첫 조각이 제목이 되고, 그 묶음의 나머지 조각은 본문에 남긴다 */
function titleFromFirst(blocks) {
  const [first, ...others] = blocks;
  if (!first) return { title: undefined, blocks: [] };
  const title = first.lead ?? first.text?.[0];
  const rest = first.lead ? { ...first, lead: undefined } : { ...first, text: (first.text || []).slice(1) };
  const filled = (b) => b.lead || b.text?.length || b.muted?.length || b.items?.length;
  return { title, blocks: [rest, ...others].filter(filled) };
}

/* 줄 아래 주황 글 한 줄 — blocks 조각을 잇고, 없으면 옛 모양 lines */
function anchorText(n) {
  const fromBlocks = (n.blocks || []).flatMap((b) => [b.lead, ...(b.text || []), ...(b.muted || [])]).filter(Boolean);
  return (fromBlocks.length > 0 ? fromBlocks : n.lines || []).join(' ');
}

/* 앰버는 하나씩, 이어 나오는 회색 안내는 한 상자에 — 순서는 그대로 둔다 */
function groupNotices(notices) {
  const out = [];
  for (const n of notices) {
    const last = out[out.length - 1];
    if (n.tone === 'neutral' && last && last.tone === 'neutral') last.items.push(n);
    else out.push({ tone: n.tone, items: [n] });
  }
  return out;
}

/* 섹션 3 보존 안내 — 여덟 문장을 «파기 · 분리 보관과 받는 법 · 급여 장부 · 설정 없음» 네 줄로.
   문장 수가 다르면(문구가 바뀌면) 문장마다 한 줄. */
function retentionGroups(text, vars) {
  // 채우기 전 문구에서 나눈다 — 날짜 표기가 «2026. 11. 18.»로 바뀌어도 묶음이 갈리지 않게
  const s = splitSentences(text).map((x) => fill(x, vars));
  /* pivit-work PW-3476 — 세무 줄의 « — » 를 마침표로 바꿔 여덟 문장이 됐다: 다섯째(머리) · 여섯째(옅게)가 그 줄 */
  if (s.length === 8) {
    return [
      { lead: s[0], text: [s[1]] },
      { text: [s[2]], muted: [s[3]] },
      { lead: s[4], muted: [s[5]] },
      { muted: [`${s[6]} ${s[7]}`] },
    ];
  }
  return s.map((x) => ({ text: [x] }));
}

function RetentionBox({ text, vars }) {
  return (
    <div className="admin-offb-retain" data-testid="offboarding-retention">
      {retentionGroups(text, vars).map((g, i) => (
        <div key={i} className="admin-offb-retain-line">
          {g.lead && <span className="admin-offb-split-lead">{g.lead}</span>}
          {g.lead && g.text?.length ? ' ' : null}
          {(g.text || []).join(' ')}
          {/* 옅은 조각은 다음 줄 — 앞에 글이 있을 때만 줄을 바꾼다(시안 <br>) */}
          {(g.muted || []).map((m, j) => (
            <span key={j}>
              {(g.lead || g.text?.length || j > 0) && <br />}
              <span className="admin-offb-split-muted">{m}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * @typedef {object} LeaveSettlementRow
 * @property {string} id
 * @property {string} label
 * @property {string} value
 * @property {string} [valueSuffix] 값 뒤 회색 꼬리 — 예 «· 법정 부여끼리 비교 기준»(정책 v1.42 §5-J-0)
 * @property {'error'} [valueTone] 값 글자를 붉게 — 줄어드는 값(«선부여 재정산 −6일» · 정책 v1.47 §5-J · pivit-work PW-3187)
 * @property {{ tone: string, text: string }} [badge]
 * @property {string} [note] 값 아래 보조 줄
 * @property {'warning'} [noteTone] 보조 줄을 앰버로
 * @property {string} [subNote] 보조 줄 아래 회색 한 줄 더 — 예 «과거 이력으로 넣은 부여분은 …»(정책 v1.47 §5-J · pivit-work PW-3187)
 *
 * @typedef {object} LeaveSettlementView
 * @property {'idle'|'loading'|'error'|'ready'} status
 * @property {string} [basis] 머리 오른쪽 «퇴사일 {날짜} 기준»
 * @property {string} [description] 머리 아래 설명 한 줄
 * @property {string} [guide] 설명 줄 바로 아래 회색 한 줄 — 연차 정산 기준 안내(정책 v1.42 §5-J-0 «블록 안내 줄»)
 * @property {string} [message] idle·loading 일 때 칸 안 한 줄
 * @property {{ title: string, desc?: string, retryLabel: string, onRetry: () => void }} [error]
 * @property {LeaveSettlementRow[]} [rows]
 * @property {{ id: string, tone: 'warn'|'neutral', title?: string, blocks: { lead?: string, text?: string[], muted?: string[],
 *   items?: { id: string, label: string, labelSuffix?: string, range: string, days: string, badges: { tone: string, text: string }[] }[] }[] }[]} [notices]
 *   `labelSuffix` 는 종류 이름 뒤 회색 꼬리 — 이름을 바꾼 휴가 종류의 «(지금 ‹새 이름›)»(휴가 기획 S184 ② · pivit-work PW-3829). 색은 달력 칩과 같은 `NoteText tone="read"`
 *   앰버는 하나씩, 이어 나오는 회색은 한 상자에 가는 선으로(PW-2998). 옛 모양 `lines: string[]` 도 받는다.
 *   `anchor: <줄 id>` 인 안내는 상자 대신 그 줄 값 아래 주황 글(`lines` 를 이어서)로 그린다
 */

/* 섹션 1 끝 «휴가 정산» 칸 — 값은 휴가 모듈이, 문장은 소비자가 채운다. 여기서는 배치만 한다 (정책 v1.27 §2-B). */
/**
 * @typedef {object} FolderHandoffView
 * @property {string} title 머리 «맡은 폴더 N개»
 * @property {string} badge 배지 «전자결재»
 * @property {string} description 언제 빠지고 비워도 된다는 한 줄
 * @property {string|null} [error] 불러오기 실패 문구 — 있으면 줄 대신 오류 상자
 * @property {string} placeholder 새 관리자 칸의 첫 항목 «새 관리자 (선택)»
 * @property {object} [serverSearch] 후보를 서버에서 찾고 나눠 받을 때 — SearchSelect 의 serverSearch 에 searching(찾는 중이면 첫 항목을
 *   숨긴다)을 더한 것. 이때 고른 사람 이름은 줄마다 `valueText` 로 준다. 안 주면 전과 같다
 * @property {Array<{ id: string, name: string, remaining: string, remainingMuted?: boolean, note?: string|null,
 *   lockedText?: string|null, value: string|null, options: Array<{ value: string, label: string }>,
 *   onChange: (v: string|null) => void }>} rows — `lockedText` 가 있으면 고르기 칸 대신 그 한 줄(admin 이 아닌 사람)
 */
function FolderHandoff({ view }) {
  return (
    <div className="admin-offb-leave" data-testid="offboarding-folders">
      <div className="admin-offb-leave-head">
        <span className="admin-offb-leave-title">{view.title}</span>
        <DpStatusBadge tone="neutral" className="admin-pill">{view.badge}</DpStatusBadge>
      </div>
      <NoteText tone="read" data-testid="offboarding-folders-desc">{view.description}</NoteText>
      {view.error ? (
        <Notice tone="error" testId="offboarding-folders-error" role="alert">{view.error}</Notice>
      ) : (
        <dl className="admin-offb-leave-rows">
          {view.rows.map((r) => (
            <div key={r.id} className="admin-offb-leave-row" data-testid={`offboarding-folder-${r.id}`}>
              <dt className="admin-offb-leave-key admin-offb-folder-name">{r.name}</dt>
              <dd className="admin-offb-leave-val admin-offb-folder-val">
                <span className="admin-offb-folder-left">
                  <span className={r.remainingMuted ? 'admin-offb-leave-note' : 'admin-offb-leave-value'}>{r.remaining}</span>
                  {r.note && <span className="admin-offb-leave-note" data-testid={`offboarding-folder-note-${r.id}`}>{r.note}</span>}
                </span>
                {r.lockedText ? (
                  <span className="admin-offb-leave-note" data-testid={`offboarding-folder-locked-${r.id}`}>{r.lockedText}</span>
                ) : (
                <div className="admin-offb-folder-select">
                  <Select
                    aria-label={`${r.name} ${view.placeholder}`}
                    value={r.value ?? ''}
                    placeholder={view.placeholder}
                    searchable
                    valueText={r.valueText}
                    serverSearch={view.serverSearch}
                    options={[...(view.serverSearch?.searching ? [] : [{ value: '', label: view.placeholder }]), ...r.options]}
                    onChange={(e) => r.onChange(e.target.value || null)}
                    data-testid={`offboarding-folder-pick-${r.id}`}
                  />
                </div>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function LeaveSettlement({ view, labels }) {
  const rows = view.rows || [];
  const all = view.notices || [];
  /* `anchor` 가 있는 앰버는 상자 줄에 끼우지 않고 그 줄 값 바로 아래 주황 글로(퇴사 정책 E91 «미사용 연차» 아래) —
     사이에 끼던 앰버가 빠져 회색 안내끼리 한 상자로 붙는다(PW-2998). 가리킨 줄이 없으면 상자 줄에 그대로 둔다 */
  const rowIds = new Set(rows.map((r) => r.id));
  const anchored = (id) => all.filter((n) => n.anchor === id);
  const notices = all.filter((n) => !n.anchor || !rowIds.has(n.anchor));
  return (
    <div className="admin-offb-leave" data-testid="offboarding-leave">
      <div className="admin-offb-leave-head">
        <span className="admin-offb-leave-title">{labels.leave.title}</span>
        <DpStatusBadge tone="neutral" className="admin-pill">{labels.leave.badge}</DpStatusBadge>
        {view.basis && (
          <span className="admin-offb-leave-basis" data-testid="offboarding-leave-basis">{view.basis}</span>
        )}
      </div>
      {view.description && <NoteText tone="read" data-testid="offboarding-leave-desc">{view.description}</NoteText>}
      {view.guide && <NoteText tone="read" data-testid="offboarding-leave-guide">{view.guide}</NoteText>}
      {view.message && (
        <Notice tone="neutral" testId="offboarding-leave-message">{view.message}</Notice>
      )}
      {view.status === 'error' && view.error && (
        <div className="admin-offb-leave-error">
          <Notice tone="error" title={view.error.title} testId="offboarding-leave-error" role="alert">
            {view.error.desc}
          </Notice>
          <Button variant="secondary" size="sm" onClick={view.error.onRetry} data-testid="offboarding-leave-retry">
            {view.error.retryLabel}
          </Button>
        </div>
      )}
      {rows.length > 0 && (
        <dl className="admin-offb-leave-rows">
          {rows.map((r) => (
            <div className="admin-offb-leave-row" key={r.id} data-testid={`offboarding-leave-row-${r.id}`}>
              <dt className="admin-offb-leave-key">{r.label}</dt>
              <dd className="admin-offb-leave-val">
                <span className="admin-offb-leave-value">
                  {r.valueTone === 'error' ? (
                    <span className="admin-offb-leave-value-text is-error" data-testid={`offboarding-leave-value-${r.id}`}>
                      {r.value}
                    </span>
                  ) : (
                    r.value
                  )}
                  {r.valueSuffix && (
                    <NoteText as="span" data-testid={`offboarding-leave-suffix-${r.id}`}>{r.valueSuffix}</NoteText>
                  )}
                  {r.badge && <DpStatusBadge tone={r.badge.tone} className="admin-pill">{r.badge.text}</DpStatusBadge>}
                </span>
                {r.note && (
                  <span className={`admin-offb-leave-note${r.noteTone === 'warning' ? ' is-warning' : ''}`}>{r.note}</span>
                )}
                {r.subNote && (
                  <span className="admin-offb-leave-note" data-testid={`offboarding-leave-subnote-${r.id}`}>{r.subNote}</span>
                )}
                {anchored(r.id).map((n) => (
                  <span
                    key={n.id}
                    className="admin-offb-leave-note is-warning"
                    data-testid={`offboarding-leave-notice-${n.id}`}
                  >
                    {anchorText(n)}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {groupNotices(notices).map((g) => (g.tone === 'neutral' ? (
        <div className="admin-offb-graybox" key={g.items[0].id}>
          {g.items.map((n) => (
            <div className="admin-offb-graybox-item" key={n.id} data-testid={`offboarding-leave-notice-${n.id}`}>
              {blocksOf(n).map((b, i) => <SplitBlock key={i} block={b} className="admin-offb-graybox-blk" />)}
            </div>
          ))}
        </div>
      ) : (
        g.items.map((n) => {
          const { title, blocks } = n.title ? { title: n.title, blocks: blocksOf(n) } : titleFromFirst(blocksOf(n));
          return (
            <SplitWarn
              key={n.id}
              title={title}
              blocks={blocks}
              testId={`offboarding-leave-notice-${n.id}`}
            />
          );
        })
      )))}
    </div>
  );
}

/* 영역 카드 하나 — 정본이 정한 규칙을 «보여주고», 고를 수 있는 자리에만 선택지를 준다. */
function AreaCard({
  area, labels, value, overridden, reason, onPick, onReason, onReset, disabled,
}) {
  const [open, setOpen] = useState(false);
  const text = labels.areas[area.id] || {};
  const choice = area.choice;
  const choiceText = choice ? labels.choices[choice.key] || {} : null;
  const whyId = `offboarding-why-body-${area.id}`;
  return (
    <div
      className={`admin-offb-area${overridden ? ' is-overridden' : ''}`}
      data-testid={`offboarding-area-${area.id}`}
    >
      <div className="admin-offb-area-head">
        <span className="admin-offb-area-name">{text.label}</span>
        <DpStatusBadge tone={area.state === 'choice' ? 'accent' : 'neutral'} className="admin-pill">
          {labels.states[area.state]}
        </DpStatusBadge>
        {overridden && <DpStatusBadge tone="warning" className="admin-pill">{labels.states.overridden}</DpStatusBadge>}
        {/* 정본은 있으나 재확인 전(§3-A) — 「정해짐」과 같게 그리면 재확인이 필요하다는 사실이 사라진다 */}
        {area.recheck && <DpStatusBadge tone="warning" className="admin-pill">{labels.states.recheck}</DpStatusBadge>}
        <button
          type="button"
          className="admin-offb-textbtn admin-offb-area-why"
          aria-expanded={open}
          aria-controls={whyId}
          data-testid={`offboarding-why-${area.id}`}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? labels.whyClose : labels.whyOpen}
        </button>
      </div>
      <p className="admin-offb-area-rule">{text.rule}</p>
      {/* 근거는 닫힌 상태가 기본 — 여덟 개를 다 펼치면 결정이 아니라 문서가 된다(§5) */}
      {open && (
        <div className="admin-offb-area-detail" id={whyId}>
          <p className="admin-offb-area-detail-text">{text.detail}</p>
        </div>
      )}
      {/* 고를 수 있는 자리 — 없는 영역에는 컨트롤 자체를 만들지 않는다(§1-A 2) */}
      {choice && (
        <div className="admin-offb-choice">
          <div className="admin-offb-choice-head">
            <p className="admin-offb-choice-label">{choiceText.label}</p>
            <p className="admin-offb-choice-why">{choiceText.why}</p>
          </div>
          {/* 하나만 고른다 — 칩은 몇 개를 고를 수 있는지 말하지 않는다 (PW-1896) */}
          <SegmentedControl
            className="admin-offb-segment"
            ariaLabel={choiceText.label}
            value={value}
            onChange={onPick}
            items={choice.options.map((opt) => ({
              value: opt,
              label: choiceText.options?.[opt] ?? opt,
              disabled,
              testId: `offboarding-pick-${choice.key}-${opt}`,
            }))}
          />
          {/* 선택지의 뜻 한 줄 — 예: «HR 아카이브»가 무엇인지(퇴사 정책 v1.24 §4-B · pivit-work PW-2083).
              위 «왜» 줄과 같은 보조 글씨다. */}
          {choiceText.note && (
            <p className="admin-offb-choice-why" data-testid={`offboarding-note-${choice.key}`}>
              {choiceText.note}
            </p>
          )}
          {/* 덮어쓰면 사유를 남긴다(Q2) — 사유 없는 예외는 감사에 답할 수 없다 */}
          {overridden && (
            <FormField
              className="admin-offb-reason"
              label={labels.reasonLabel}
              required
              labelExtra={(
                <button
                  type="button"
                  className="admin-offb-textbtn is-underline"
                  data-testid={`offboarding-reset-${choice.key}`}
                  disabled={disabled}
                  onClick={onReset}
                >
                  {labels.resetToDefault}
                </button>
              )}
            >
              <TextArea
                rows={2}
                value={reason}
                placeholder={labels.reasonPlaceholder}
                invalid={!reason.trim()}
                disabled={disabled}
                data-testid={`offboarding-reason-${choice.key}`}
                onChange={(e) => onReason(e.target.value)}
              />
            </FormField>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * @param {object} props
 * @param {{ id: string, name: string, email?: string, avatarUrl?: string, department?: string,
 *   position?: string, resignedAt?: string|null, lastWorkingDate?: string|null, leaderOf?: string[], groupHeadOf?: string[],
 *   hireDate?: string|null }} props.member  `hireDate`('YYYY-MM-DD') 가 있으면 그보다 앞 퇴사일은 칸 아래 이유 글 + 실행 막힘(같은 날은 됨 · pivit-work PW-3320)
 * @param {string} props.today 'YYYY-MM-DD' — 조직 시간대의 오늘. 캔버스는 시계를 읽지 않는다
 * @param {{ okrPersonal: string, evalDrafts: string }} props.defaults 워크스페이스 퇴사 처리 기본값
 * @param {{ active: number, minimum?: number|null }} props.seats
 * @param {boolean} [props.running]
 * @param {string|null} [props.error] 실행 실패 문구 — 버튼 위에 그린다
 * @param {() => void} props.onBack
 * @param {() => void} props.onCancel
 * @param {(payload: object) => void} props.onRun
 * @param {object} [props.labels] 기본 라벨 위에 깊게 덮는다
 * @param {(iso: string) => string} [props.formatDate] 섹션 3 제목의 날짜 표기
 * @param {(resignationDate: string) => string} [props.confirmDateOf] 고른 퇴사일로 실행하면 퇴사가 확정되는 날
 *   ('YYYY-MM-DD'). 라벨의 `{confirmDate}` 자리를 채운다 — 규칙(기준일 · 14일)은 소비자가 갖는다 (pivit-work PW-2083)
 * @param {(resignationDate: string) => string} [props.revertDeadlineOf] 고른 퇴사일로 실행하면 퇴사를 취소할 수 있는
 *   마지막 날('YYYY-MM-DD'). 라벨의 `{deadline}` 자리를 채운다 (pivit-work PW-2142 · 정책 v1.26 §5-F «화면 문구 기준»)
 * @param {LeaveSettlementView|null} [props.leaveSettlement] 섹션 1 끝 «휴가 정산» 칸에 그릴 것. 없으면(휴가 애드온 꺼짐) 칸이 없다.
 *   값은 휴가 모듈이 계산하고 문장은 소비자가 채운다 — 캔버스는 더하거나 곱하지 않는다 (pivit-work PW-2375 · 정책 v1.27 §2-B · §5-J)
 * @param {Array<{ id: string, text: string }>} [props.extraEffects] 섹션 3 «실행하면 일어나는 일» 목록 끝에 더할 줄. 문장과
 *   보일지 말지는 소비자가 정한다 — 예: «걸어 둔 예정 발령 N건은 반영되지 않고 적용일에 취소됩니다.» (pivit-work PW-2349 · 퇴사 정책 §2 머리)
 * @param {FolderHandoffView|null} [props.folderHandoff] 섹션 3 보존 안내 상자 아래 «맡은 폴더 N개» 블록(전자결재 폴더 관리자일 때만).
 *   폴더마다 남는 관리자 문구와 새 관리자 고르기 — 문장 · 후보 · 고른 값은 소비자가 갖고, 캔버스는 «휴가 정산» 블록과 같은 부품으로 그린다
 *   (pivit-work PW-2676 · 퇴사 정책 §2-C · §5-K). 고르지 않아도 실행은 막지 않는다
 * @param {(dates: { resignationDate: string, lastDay: string }) => void} [props.onDatesChange] 퇴사일·마지막 출근일이
 *   바뀔 때(처음 그릴 때 포함) 부른다 — 휴가 정산을 다시 계산하라는 신호다
 */
export default function AdminOffboardingCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  member,
  today,
  defaults,
  seats,
  running = false,
  error = null,
  onBack,
  onCancel,
  onRun,
  labels: providedLabels,
  formatDate,
  confirmDateOf,
  revertDeadlineOf,
  leaveSettlement = null,
  onDatesChange,
  extraEffects = [],
  folderHandoff = null,
  /* 섹션 1 «회수하지 않은 자산 N건» 한 줄 (pivit-work PW-2600 · 퇴사 정책 §2-D) — `{ items: [{ id, assetNo, kindName }], onView }`.
     대상자가 «사용 중»으로 지급받은 자산(책상에 둔 것 제외)을 소비자가 넘긴다. 없거나 0건이거나 못 불러왔으면 줄이 없다.
     실행 조건(§5-A)에 들지 않는다 — 막지 않고 알린다. */
  unreturnedAssets = null,
  /* 그리지 않을 영역 id — 그 기능이 아직 공개 전인 환경(pivit-work PW-3273 광장 «praise»). 안 주면 영역 전부. */
  hiddenAreas = [],
}) {
  const labels = merge(ADMIN_OFFBOARDING_DEFAULT_LABELS, providedLabels);
  const areas = OFFBOARDING_AREAS.filter((a) => !hiddenAreas.includes(a.id));
  const sep = labels.listSeparator;

  const [type, setType] = useState(OFFBOARDING_TYPE_IDS[0]);
  // 퇴사일이 비고 마지막 출근일만 있으면 그날 — 오늘로 채우면 앞날인 마지막 출근일이 퇴사일보다 늦어 열자마자 오류다(정책 §5 «퇴사일» · E125 · pivit-work PW-2982)
  const [resignationDate, setResignationDate] = useState(member.resignedAt || member.lastWorkingDate || today);
  const [lastDay, setLastDay] = useState(member.lastWorkingDate || member.resignedAt || today);
  // 마지막 출근일의 기본은 «퇴사일과 같은 값»이다(정책 §5 표). 그래서 퇴사일을 바꾸면 따라간다 —
  // 오늘로 미리 채운 채 앞날 퇴사를 예약하면 목록이 「퇴직 예정 D-0」→「출근 종료」로 보였다(PW-1169).
  // 어드민이 마지막 출근일을 직접 고쳤거나, 구성원에게 이미 넣어 둔 값이 있으면 따라가지 않는다.
  const [lastDayTouched, setLastDayTouched] = useState(Boolean(member.lastWorkingDate));
  const [picks, setPicks] = useState(() => {
    const out = {};
    for (const a of CHOICE_AREAS) out[a.choice.key] = defaults?.[a.choice.key];
    return out;
  });
  const [reasons, setReasons] = useState({});
  const [typedName, setTypedName] = useState('');
  const [note, setNote] = useState('');

  // onDatesChange 는 소비자가 그릴 때마다 새로 만들 수 있다 — 날짜가 바뀔 때만 부르려고 최신 함수를 ref 로 든다
  const onDatesChangeRef = useRef(onDatesChange);
  useEffect(() => {
    onDatesChangeRef.current = onDatesChange;
  });
  useEffect(() => {
    onDatesChangeRef.current?.({ resignationDate, lastDay });
  }, [resignationDate, lastDay]);

  const isOverridden = (key) => picks[key] !== defaults?.[key];
  const overriddenAreas = CHOICE_AREAS.filter((a) => isOverridden(a.choice.key));
  const missingReason = overriddenAreas.filter((a) => !(reasons[a.choice.key] || '').trim());
  const recheckAreas = OFFBOARDING_AREAS.filter((a) => a.recheck);

  const nameOk = typedName.trim() === member.name;
  const lastDayAfter = Boolean(lastDay && resignationDate && lastDay > resignationDate);
  const beforeHire = resignationBeforeHire(resignationDate, member.hireDate);
  const tooOld = resignationTooOld(resignationDate, today);
  const due = today >= resignationDate;
  const canRun = offboardingCanRun({
    memberName: member.name, typedName, resignationDate, lastDay, picks, defaults, reasons,
    hireDate: member.hireDate, today,
  });

  const activeSeats = Number(seats?.active) || 0;
  const afterSeats = Math.max(0, activeSeats - 1);
  const minimum = seats?.minimum;
  const underMinimum = typeof minimum === 'number' && afterSeats < minimum;
  const leaderOf = member.leaderOf || [];
  const groupHeadOf = member.groupHeadOf || [];
  const dateText = formatDate && resignationDate ? formatDate(resignationDate) : dayInText(resignationDate);
  const confirmDate = confirmDateOf && resignationDate ? confirmDateOf(resignationDate) : '';
  const confirmDateText = formatDate && confirmDate ? formatDate(confirmDate) : dayInText(confirmDate);
  const deadline = revertDeadlineOf && resignationDate ? revertDeadlineOf(resignationDate) : '';
  const deadlineText = formatDate && deadline ? formatDate(deadline) : dayInText(deadline);
  const dateVars = { confirmDate: confirmDateText, deadline: deadlineText };

  const areaLabel = (a) => labels.areas[a.id]?.label ?? a.id;
  // 경고 글 나누기(PW-2998) — 재확인: 첫 문장이 주황 제목 · 나머지 옅게 / 조직장: «… 의 리드입니다.» 진하게 · 후임 안내 보통
  // 문장은 채우기 «전» 문구에서 나눈다 — 조직 이름 · 영역 이름 안의 «. »에서 끊기지 않게
  const [recheckHead, ...recheckRest] = splitSentences(labels.recheckNotice)
    .map((x) => fill(x, { areas: recheckAreas.map(areaLabel).join(sep) }));
  const [leaderLead, ...leaderRest] = splitSentences(labels.effects.leaderOf)
    .map((x) => fill(x, { names: leaderOf.join(sep) }));
  const [groupHeadLead, ...groupHeadRest] = splitSentences(labels.effects.groupHeads)
    .map((x) => fill(x, { names: groupHeadOf.join(' · ') }));

  const run = () => {
    if (!canRun || running) return;
    const outReasons = {};
    for (const a of overriddenAreas) outReasons[a.choice.key] = (reasons[a.choice.key] || '').trim();
    onRun?.({
      type,
      resignationDate,
      lastDay,
      picks: { ...picks },
      reasons: outReasons,
      note: note.trim(),
    });
  };

  return (
    <div className="admin-canvas admin-offb" data-testid="offboarding-canvas">
      <div className="admin-offb-header">
        <button
          type="button"
          className="admin-offb-textbtn admin-offb-back"
          data-testid="offboarding-back"
          disabled={running}
          onClick={onBack}
        >
          {labels.back}
        </button>
        <h1 className={`admin-offb-title${titleHelp ? ' tvh-title-row' : ''}`}>{labels.title}{titleHelp}</h1>
        <p className="admin-page-subtitle">{labels.subtitle}</p>
        {/* 되돌릴 수 없는 것은 데이터 처리이고, 재직 상태는 «퇴사 취소»로 되돌릴 수 있다 (PW-1336 · §2) */}
        {labels.subtitleNote && (
          <p className="admin-page-subtitle" data-testid="offboarding-subtitle-note">{labels.subtitleNote}</p>
        )}
      </div>

      {/* 1 — 대상자 */}
      <Section n="1" title={labels.sections.target}>
        <div className="admin-offb-person">
          <Avatar name={member.name} photo={member.avatarUrl || null} size={40} />
          <div className="admin-offb-person-text">
            <p className="admin-offb-person-name">
              {member.name}
              {member.position && <span className="admin-offb-person-position">{member.position}</span>}
            </p>
            <p className="admin-offb-person-meta">
              {[member.department, member.email].filter(Boolean).join(sep)}
            </p>
          </div>
        </div>

        {/* 회수하지 않은 자산 — 대상자 카드 바로 아래 · 퇴사 유형 위. 섹션 3 «예약» 안내와 같은 중립 띠(경고색 없음 · §2-D) */}
        {unreturnedAssets?.items?.length > 0 && (
          <Notice
            tone="neutral"
            testId="offboarding-unreturned-assets"
            title={[
              fill(labels.unreturnedAssets.title, { count: unreturnedAssets.items.length }),
              ...unreturnedAssets.items.map((a) => [a.assetNo, a.kindName].filter(Boolean).join(' ')),
            ].join(sep)}
            action={unreturnedAssets.onView && (
              <Button
                variant="secondary"
                size="sm"
                disabled={running}
                onClick={unreturnedAssets.onView}
                data-testid="offboarding-unreturned-assets-view"
              >
                {labels.unreturnedAssets.view}
              </Button>
            )}
          >
            {labels.unreturnedAssets.desc}
          </Notice>
        )}

        <div className="admin-offb-fields">
          <FormField group label={labels.typeLabel} className="admin-offb-field is-type">
            <SegmentedControl
              className="admin-offb-segment"
              ariaLabel={labels.typeLabel}
              value={type}
              onChange={setType}
              items={OFFBOARDING_TYPE_IDS.map((id) => ({
                value: id,
                label: labels.types[id] ?? id,
                disabled: running,
                testId: `offboarding-type-${id}`,
              }))}
            />
          </FormField>
          {/* 세부 사유(선택) — 실행 조건에 들지 않는다. 모양은 같은 화면 «기본값을 덮어쓴 사유» 칸과 같다 (PW-1693 · §5-I) */}
          <FormField
            className="dp-field admin-offb-field is-type"
            label={labels.noteLabel}
            hint={labels.noteHint}
            labelExtra={(
              <NoteText as="span" data-testid="offboarding-note-count">
                {fill(labels.noteCount, { count: note.length, max: OFFBOARDING_NOTE_MAX })}
              </NoteText>
            )}
          >
            <TextArea
              rows={3}
              value={note}
              maxLength={OFFBOARDING_NOTE_MAX}
              placeholder={labels.notePlaceholder}
              disabled={running}
              data-testid="offboarding-note"
              onChange={(e) => setNote(e.target.value.slice(0, OFFBOARDING_NOTE_MAX))}
            />
          </FormField>
          <FormField
            className="dp-field admin-offb-field"
            label={labels.resignationDate}
            required
            error={
              !resignationDate
                ? labels.resignationDateRequired
                : beforeHire
                  ? labels.resignationBeforeHire
                  : tooOld
                    ? labels.resignationTooOld
                    : undefined
            }
          >
            <span className="admin-offb-date">
              <CalendarGlyph size={20} className="admin-offb-date-icon" />
              <DateInput
                className="admin-offb-date-input"
                value={resignationDate}
                today={today}
                disabled={running}
                data-testid="offboarding-resignation-date"
                onChange={(v) => {
                  setResignationDate(v);
                  if (!lastDayTouched && v) setLastDay(v);
                }}
              />
            </span>
          </FormField>
          <FormField
            className="dp-field admin-offb-field"
            label={labels.lastDay}
            error={
              lastDayAfter
                ? labels.lastDayAfterResignation
                : !beforeHire && lastDayBeforeHire(lastDay, member.hireDate)
                  ? labels.lastDayBeforeHire
                  : undefined
            }
            hint={labels.lastDayHint}
          >
            <span className="admin-offb-date">
              <CalendarGlyph size={20} className="admin-offb-date-icon" />
              <DateInput
                className="admin-offb-date-input"
                value={lastDay}
                today={today}
                disabled={running}
                data-testid="offboarding-last-day"
                onChange={(v) => {
                  setLastDayTouched(true);
                  setLastDay(v);
                }}
              />
            </span>
          </FormField>
        </div>
        {leaveSettlement && <LeaveSettlement view={leaveSettlement} labels={labels} />}
      </Section>

      {/* 2 — 데이터 처리 */}
      <Section n="2" title={labels.sections.data} desc={splitSentences(labels.sections.dataDesc)}>
        {recheckAreas.length > 0 && (
          <SplitWarn
            title={recheckHead}
            blocks={recheckRest.length ? [{ muted: recheckRest, read: true }] : []}
            testId="offboarding-recheck-notice"
          />
        )}
        <div className="admin-offb-areas">
          {areas.map((area) => {
            const key = area.choice?.key;
            return (
              <AreaCard
                key={area.id}
                area={area}
                labels={labels}
                disabled={running}
                value={key ? picks[key] : undefined}
                overridden={Boolean(key) && isOverridden(key)}
                reason={key ? reasons[key] || '' : ''}
                onPick={(v) => setPicks((p) => ({ ...p, [key]: v }))}
                onReason={(v) => setReasons((r) => ({ ...r, [key]: v }))}
                /* 선택값과 사유를 «동시에» 지운다 — 사유만 남으면 다음 사람이 이유를 묻는다(§4-A · E5) */
                onReset={() => {
                  setPicks((p) => ({ ...p, [key]: defaults?.[key] }));
                  setReasons((r) => {
                    const next = { ...r };
                    delete next[key];
                    return next;
                  });
                }}
              />
            );
          })}
        </div>
      </Section>

      {/* 3 — 일어나는 일 */}
      <Section
        n="3"
        testId="offboarding-effects-title"
        title={due ? labels.sections.effectsDue : fill(labels.sections.effectsScheduled, { date: dateText })}
      >
        <div className="admin-offb-stack">
          {/* E3 — 조직장·스쿼드 리드면 자리가 빈다는 것을 먼저 말한다. 실행은 막지 않고 자동 승계도 없다 */}
          {leaderOf.length > 0 && (
            <SplitWarn
              title={labels.effects.leaderWarning}
              blocks={[{ lead: leaderLead, text: leaderRest }]}
              testId="offboarding-leader-warning"
            >
              {/* pivit-work PW-2597 · E3 · E113 — «매니저가 바뀌는 {N}명에게 퇴사 처리가 실행될 때 알립니다.»(앱이 짓는다 · 없으면 줄 없음) · 맨 아래.
                  누가 알림을 받는지 누르기 전에 읽어야 하는 안내라 흐린 회색이 아니라 설명 글 색(is-read) — pivit-work PW-3523 */}
              {member.leaderManagerNotice && (
                <div className="admin-offb-split-line is-fix is-read">
                  <span className="admin-offb-split-muted" data-testid="offboarding-leader-manager-notice">
                    {member.leaderManagerNotice}
                  </span>
                </div>
              )}
              {groupHeadOf.length > 0 && (
                <SplitBlock
                  block={{ lead: groupHeadLead, text: groupHeadRest }}
                  className="admin-offb-split-line"
                  testId="offboarding-group-head-warning"
                />
              )}
            </SplitWarn>
          )}
          {leaderOf.length === 0 && groupHeadOf.length > 0 && (
            <SplitWarn
              title={groupHeadLead}
              blocks={[{ text: groupHeadRest }]}
              testId="offboarding-group-head-warning"
            />
          )}
          {!due && resignationDate && (
            <Notice tone="neutral" testId="offboarding-schedule-notice">
              {labels.effects.scheduleNotice}
            </Notice>
          )}
          <ul className="admin-offb-effects">
            <li>{labels.effects.status}</li>
            <li data-testid="offboarding-seats">
              {fill(labels.effects.seats, { from: activeSeats, to: afterSeats })}{' '}
              {underMinimum
                ? <span data-testid="offboarding-seats-minimum">{fill(labels.effects.seatsMinimum, { minimum })}</span>
                : labels.effects.seatsBilling}
            </li>
            <li>{labels.effects.candidates}</li>
            <li>{labels.effects.oneOnOne}</li>
            {/* 휴가 정산 고정 · 퇴사일 이후 휴가 취소 — 휴가 애드온이 켜진 회사만 (정책 v1.27 §2 · pivit-work PW-2375) */}
            {leaveSettlement && labels.effects.leaveSettlement && (
              <li data-testid="offboarding-leave-effect">{labels.effects.leaveSettlement}</li>
            )}
            {/* 따로 보관 · 지우는 때 — 완료일 밤. 즉시와 예약이 첫 마디가 다르다 (퇴사 정책 §5-L ③ · pivit-work PW-2576) */}
            {labels.effects.purgeTiming && (
              <li data-testid="offboarding-purge-timing">
                {!due && labels.effects.purgeTimingScheduled
                  ? fill(labels.effects.purgeTimingScheduled, { date: dateText, ...dateVars })
                  : fill(labels.effects.purgeTiming, dateVars)}
              </li>
            )}
            {extraEffects.map((e) => (
              <li key={e.id} data-testid={`offboarding-extra-effect-${e.id}`}>{e.text}</li>
            ))}
          </ul>
          <RetentionBox text={labels.effects.retention} vars={dateVars} />
          {folderHandoff && <FolderHandoff view={folderHandoff} />}
        </div>
      </Section>

      {/* 4 — 확인 */}
      <Section
        n="4"
        title={labels.sections.confirm}
        desc={!due && labels.sections.confirmDescScheduled
          ? fill(labels.sections.confirmDescScheduled, { date: dateText, ...dateVars })
          : fill(labels.sections.confirmDesc, dateVars)}
      >
        <div className="admin-offb-stack">
          {missingReason.length > 0 && (
            <Notice tone="warn" testId="offboarding-missing-reason">
              {fill(labels.missingReason, { areas: missingReason.map(areaLabel).join(sep) })}
            </Notice>
          )}
          {error && (
            <Notice tone="error" role="alert" testId="offboarding-error">{error}</Notice>
          )}
          <div className="admin-offb-confirm">
            <FormField
              className="admin-offb-name"
              label={labels.nameLabel}
              error={typedName && !nameOk ? labels.nameMismatch : undefined}
            >
              <TextInput
                value={typedName}
                placeholder={member.name}
                autoComplete="off"
                disabled={running}
                data-testid="offboarding-name-input"
                onChange={(e) => setTypedName(e.target.value)}
              />
            </FormField>
            <div className="admin-offb-actions">
              <Button
                variant="ghost"
                disabled={running}
                data-testid="offboarding-cancel"
                onClick={onCancel}
              >
                {labels.cancel}
              </Button>
              <Button
                variant="danger"
                disabled={!canRun || running}
                data-testid="offboarding-run"
                onClick={run}
              >
                {running ? labels.running : due ? labels.run : labels.reserve}
              </Button>
            </div>
          </div>
        </div>
      </Section>
    </div>
  );
}
