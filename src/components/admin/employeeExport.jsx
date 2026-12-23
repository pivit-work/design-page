import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { fillExportCaption } from './employeeExportItems.js';
import ModalShell from '../shared/ModalShell.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import FormField from '../shared/FormField.jsx';
import TextInput from '../shared/TextInput.jsx';
import PasswordInput from '../shared/PasswordInput.jsx';
import { AlertTriangleGlyph } from '../shared/lineIcons.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';

/**
 * 명부 내보내기 공용 부품 — `screen-admin-employees-export.policy.md`.
 *
 * 🔴 **왜 별도 모듈인가** (PW-411). 이 부품들은 원래 `AdminEmployeeSheetCanvas.jsx`
 * 안의 로컬 함수였다. 그런데 「전체 구성원」 탭은 목록·스프레드시트 **두 뷰**이고
 * (`admin-employees-two-views`), 두 뷰는 동시에 마운트된 채 감춘 쪽이 `hidden` 이다.
 * 그래서 목록 뷰를 보고 있어도 내보내기 버튼은 시트 쪽 DOM 의 크기 0 인 영역 안에
 * 있었고, 「현재 화면 그대로」 는 **보고 있지 않은 뷰**의 열을 셌다.
 *
 * 두 뷰가 같은 부품을 쓰면 (a) 버튼·모달의 모양과 `data-testid` 가 갈리지 않고
 * (b) 범위 캡션의 인원·열 수 계산이 한 곳에서만 산다. 뷰마다 따로 세면 같은 상태에서
 * 다른 숫자가 나오고, 어느 쪽이 맞는지는 받은 파일을 열어 봐야 안다.
 */

const T = {
  font: 'var(--font-family-body)',
  card: '#fff',
  bg: '#F8FAFC',
  border: '#E2E8F0',
  text: '#0F172A',
  sub: '#64748B',
  muted: '#94A3B8',
  accent: '#4F6AF5',
};

/* 아이콘은 이모지(⭳ · 🔒)가 아니라 인라인 SVG 다 — OS·폰트마다 모양이 달라지고
   color 를 상속하지 않아 버튼·캡션 안에서 혼자 튄다. */
export function IconDownload({ size = 14 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden focusable={false} style={{ display: 'block', flexShrink: 0 }}
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M4 19h16" />
    </svg>
  );
}

export function IconLock({ size = 12 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden focusable={false} style={{ display: 'inline-block', verticalAlign: '-1px', flexShrink: 0 }}
    >
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * 명부 내보내기 버튼 + 범위 드롭다운 — 정책 §2-1 · §2-2.
 *
 * 별도 라우트·미리보기 화면을 만들지 않는다. **목록 자체가 미리보기**이고, 여기에
 * 필드 체크박스를 또 두면 사용자가 표와 체크박스 두 곳에서 열을 관리하게 된다(§1).
 *
 * items: [{ id, label, caption, warn, sensitive }]
 */
export function ExportMenu({ items, disabled, busy, labels, onPick }) {
  const L = labels || {};
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menuRef = useRef(null);
  // 기본은 버튼 **왼쪽 모서리** 기준. 오른쪽으로 넘칠 때만 오른쪽 정렬로 뒤집는다.
  //
  // 한쪽으로 고정하면 반드시 한 레이아웃에서 잘린다: 우측 정렬은 이 버튼이 툴바
  // 왼편에 오는 좁은 화면에서 사이드바 아래로 밀려 잘렸고(브라우저 검증에서 발견),
  // 좌측 고정은 툴바가 한 줄로 펴져 버튼이 오른쪽 끝에 붙는 넓은 화면에서 여유가
  // 3px 밖에 없다 — 영문 로케일처럼 항목 문구가 길어지면 그대로 넘친다.
  const [alignRight, setAlignRight] = useState(false);
  useLayoutEffect(() => {
    if (!open || !menuRef.current) return;
    const r = menuRef.current.getBoundingClientRect();
    setAlignRight(r.right > window.innerWidth - 8);
  }, [open, items]);
  useDismissLayer(() => setOpen(false), ref, null, open);
  // 대상 0명이면 열리지도 않는다 — **빈 파일을 만들지 않는다**(E1).
  const blocked = disabled || busy;
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <Tooltip content={disabled ? (L.emptyTooltip || '내보낼 대상이 없습니다') : undefined}>
      <button
        type="button"
        data-testid="export-roster-button"
        disabled={blocked}
        onClick={() => setOpen((v) => !v)}
        /* 표 위 버튼 줄의 [컬럼]·[CSV 업로드]와 같은 어드민 버튼(회색 · 작게) — 혼자 흰 테두리로 칠해 높이·바탕이 갈렸다 (pivit-work PW-2932) */
        className="admin-emp-btn is-ghost is-sm"
      >
        <IconDownload size={14} />
        {busy ? (L.preparing || '생성 중…') : (L.button || '명부 내보내기')}
      </button>
      </Tooltip>
      {open && !blocked && (
        <div
          ref={menuRef}
          data-testid="export-roster-menu"
          data-align={alignRight ? 'right' : 'left'}
          style={{
            position: 'absolute', top: 'calc(100% + 4px)', zIndex: 60, minWidth: 260,
            ...(alignRight ? { right: 0 } : { left: 0 }),
            background: T.card, border: `1px solid ${T.border}`, borderRadius: 10,
            boxShadow: '0 12px 32px -8px rgba(15,23,42,.24)', padding: 6,
          }}
        >
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              data-testid={`export-scope-${it.id}`}
              onClick={() => { setOpen(false); onPick(it.id); }}
              style={{
                display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', borderRadius: 7,
                border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: T.font,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = T.bg; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 700, color: T.text }}>{it.label}</div>
              {/* 용도 한 줄(§2-2) — 아래 캡션과 같은 회색 11px. 파일 기준이 여럿이라 어느 것을 받을지 고르게 한다. */}
              {it.purpose && (
                <div data-testid={`export-scope-${it.id}-purpose`} style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>
                  {it.purpose}
                </div>
              )}
              <div style={{ fontSize: 11, color: T.muted, marginTop: 2, display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                <span>{it.caption}</span>
                {/* 제출용 명부에 퇴사자가 섞여 나가는 게 가장 흔한 사고다 —
                    막지는 않고(퇴직정산·보험 상실신고 수요) amber 로 경고만 한다(E3). */}
                {it.warn && <span style={{ color: '#B45309', fontWeight: 700 }}>· {it.warn}</span>}
                {it.sensitive && (
                  <span style={{ color: '#B45309', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    · <IconLock size={11} />{it.sensitive}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const EXPORT_REASON_MAX = 200;

/** 파일 비밀번호가 조건에 안 맞는 까닭 — `chars` 못 쓰는 글자 · `weak` 짧거나 안 섞임 · 빈칸이거나 맞으면 null (정책 §2-3-A «최소 조건»). */
function exportPasswordProblem(pw) {
  if (!pw) return null;
  if (!/^[\x21-\x7E]+$/.test(pw)) return 'chars';
  return pw.length < 8 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw) ? 'weak' : null;
}

/**
 * 연봉 포함 확인 모달 — 정책 §2-3.
 *
 * 열람이 이미 허용된 상태에서도 **반출에는 확인을 한 번 더** 건다. 화면에서 보는
 * 것과 파일로 내보내는 것은 위험도가 다르다 — 파일은 화면을 떠나 메일·메신저로
 * 재배포되고 회수 경로가 없다.
 *
 * 기본 포커스는 `[연봉 빼고 내보내기]` 다. 명부 요청의 대다수는 연봉이 필요 없고,
 * 연봉 열은 다른 목적으로 켜 둔 채 잊혀 있기 쉽다 — 실수의 기본값을 안전한 쪽에 둔다.
 */
export function SalaryExportModal({ count, columnCount, labels, riskyLast = true, initialReason = '', onExclude, onInclude, onClose }) {
  const L = labels || {};
  // 사유·비밀번호는 이 창의 상태에만 둔다 — 창이 닫히면 함께 사라진다(정책 §2-3-A «비밀번호는 누구도 다시 볼 수 없다»).
  const [reason, setReason] = useState(initialReason);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const passwordProblem = exportPasswordProblem(password);
  const passwordError = passwordProblem === 'chars'
    ? L.passwordChars || '영문, 숫자, 기호만 쓸 수 있습니다'
    : passwordProblem === 'weak'
      ? L.passwordWeak || '영문과 숫자를 섞어 8자 이상으로 정해 주세요'
      : undefined;
  const mismatch = confirm !== '' && password !== confirm;
  const canInclude = reason.trim() !== '' && password !== '' && !passwordProblem && password === confirm;
  const excludeRef = useRef(null);
  // Esc·막 클릭·닫기 X 는 공용 창 틀(ModalShell · PW-836)이 onClose 로 부른다.
  useEffect(() => {
    excludeRef.current?.focus();
  }, []);
  const fill = (s) =>
    String(s || '').split('{count}').join(String(count)).split('{columns}').join(String(columnCount));
  const chips = fill(L.salaryBody || '대상 {count}명 · {columns}열 · 연봉 열 포함').split(' · ').filter(Boolean);
  return (
    <ModalShell
      title={L.salaryTitle || '연봉이 포함된 명부를 내보냅니다'}
      titleId="export-salary-title"
      closeLabel={L.close || '닫기'}
      onClose={onClose}
      zIndex={9999}
      // 버튼 셋(«민감 3종 빼고 내보내기» · «보상 열 빼고 내보내기» · «포함해 내보내기»)이 기본 폭에서도, 넓은 틀(640)에서도
      // 두 줄로 꺾였다 — 글자 폭 146px 이 들어가는 720 으로 둔다(pivit-work PW-3631 로컬 확인 · 리뷰 2회차).
      className="adm-shell admin-emp-export-shell"
      testId="export-salary-modal"
      footer={
        <>
          <button
            type="button"
            className="tl-group-modal-btn tl-group-modal-btn-secondary"
            onClick={onClose}
          >
            {L.cancel || '취소'}
          </button>
          <button
            type="button"
            ref={excludeRef}
            className="tl-group-modal-btn tl-group-modal-btn-primary"
            data-testid="export-salary-exclude"
            onClick={onExclude}
          >
            {L.salaryExclude || '연봉 빼고 내보내기'}
          </button>
          <button
            type="button"
            className="tl-group-modal-btn adm-btn-danger-ghost"
            data-testid="export-salary-include"
            disabled={!canInclude}
            onClick={() => onInclude({ reason: reason.trim(), password })}
          >
            {L.salaryInclude || '포함해 내보내기'}
          </button>
        </>
      }
    >
      {/* [PW-2042] 요약 한 줄(«대상 N명 · N열 · 연봉 열 포함»)을 « · » 마다 딱지로 — 문구는 그대로다.
          마지막 조각(무엇이 담기나)만 빨강(매니저 팀 요약의 위험 점수 딱지 색). 전체 필드 창도 마지막이
          «연봉·계좌번호·주민번호 포함»이라 같은 빨강이다(pivit-work PW-3631).
          감사 로그 안내는 노란 주의 상자(1on1 시작 화면 «주의» 딱지 색). 클래스는 admin.css 「PW-2042」. */}
      <div className="adm-shell-body">
        <div className="adm-modal-badges" data-testid="export-salary-badges">
          {chips.map((c, i) => (
            <StatusBadge
              key={i}
              className={riskyLast && i === chips.length - 1 && chips.length > 1 ? 'adm-danger-chip' : 'adm-meta-pill'}
              data-testid="export-salary-chip"
            >
              {c}
            </StatusBadge>
          ))}
        </div>
        <div className="adm-warn-box" data-testid="export-salary-audit">
          <AlertTriangleGlyph size={18} />
          <span>{L.salaryAudit || '이 반출은 감사 로그에 기록됩니다 — 실행자·시각·조건·행 수'}</span>
        </div>
        {/* 파일에 없는 기록 안내(«업로드 양식 그대로» · §2-5 「안내」) — 주는 범위만 줄이 생긴다. */}
        {L.salaryNote && (
          <div data-testid="export-salary-note" className="adm-modal-note">{L.salaryNote}</div>
        )}
        {/* 포함해 받을 때만 쓰는 칸 — 빼고 받는 버튼은 이 칸과 상관없이 눌린다(정책 §2-3-A · pivit-work PW-4136). */}
        <div data-testid="export-lock-guide" className="adm-modal-note">
          {L.lockGuide || '포함해 내보내려면 아래를 채워 주세요. 파일은 비밀번호로 잠근 압축 파일(ZIP)이고, 풀면 CSV가 나옵니다.'}
        </div>
        <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={L.reasonLabel || '내려받는 사유 (필수)'}>
          <TextInput
            className="admin-emp-input"
            data-testid="export-lock-reason"
            aria-required="true"
            maxLength={EXPORT_REASON_MAX}
            placeholder={L.reasonPlaceholder || '예: 급여 이체 자료 제출'}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </FormField>
        <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={L.passwordLabel || '파일 비밀번호 (필수)'}
          error={passwordError} errorTestId="export-lock-password-error">
          <PasswordInput
            className="admin-emp-input"
            data-testid="export-lock-password"
            aria-required="true"
            autoComplete="new-password"
            placeholder={L.passwordPlaceholder || '영문과 숫자를 섞어 8자 이상'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>
        <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={L.passwordConfirmLabel || '비밀번호 확인 (필수)'}
          error={mismatch ? L.passwordMismatch || '비밀번호가 일치하지 않습니다' : undefined} errorTestId="export-lock-confirm-error">
          <PasswordInput
            className="admin-emp-input"
            data-testid="export-lock-confirm"
            aria-required="true"
            autoComplete="new-password"
            placeholder={L.passwordConfirmPlaceholder || '한 번 더 입력'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </FormField>
        <div data-testid="export-lock-password-note" className="adm-modal-note is-hint">
          {L.passwordNote || '비밀번호는 보관하지 않습니다. 잊으면 다시 내려받아야 합니다. 받는 사람에게는 파일과 다른 방법으로 알려 주세요.'}
        </div>
      </div>
    </ModalShell>
  );
}
