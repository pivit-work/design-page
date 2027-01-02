/**
 * 구성원 기록 모달 3종 — HR 기록 · 연봉 이력 · 대표(CEO) 지정 확인.
 *
 * 🔴 **왜 별도 모듈인가 (PW-576).** 이 셋은 원래 `AdminEmployeeSheetCanvas.jsx`
 * (스프레드시트 뷰) 안에 있었다. 2026-09-02 정기미팅 §1 (David) 이 그 뷰를 폐기해
 * 파일이 통째로 사라지는데, **모달 셋은 화면과 함께 사라지면 안 되는 것**이다 —
 * 학력·경력·자격증·부양가족·서류·신원 정보를 보는 자리가 제품에서 없어지고,
 * 연봉 이력과 대표 지정도 진입점을 잃는다. 기획서 `admin-spec.md` §3.2.4·§3.6-A 는
 * 이것들을 **목록 뷰의 편집 패널·행 메뉴** 몫으로 정하고 있다.
 *
 * 그래서 시트를 걷어내기 전에 여기로 **옮겨** 두고, 목록 뷰가 그대로 쓴다.
 * 코드는 옮긴 것이고 동작은 바뀌지 않았다 — 시트에서 열든 패널에서 열든 같은 창이다.
 */
import { createContext, useContext, useState, useEffect, useLayoutEffect, useMemo, useId, useRef } from 'react';
import Checkbox from '../shared/Checkbox.jsx';
import DateInput from '../shared/DateInput.jsx';
import TextInput from '../shared/TextInput.jsx';
import { todayIsoInZone } from '../shared/calendarDate.js';
import { dayInText, rangeMark, spanText } from '../shared/displayDay.js';
import { certExpiresBeforeIssued } from '../shared/certificationPeriod.js';
import { educationRuleError, educationFormatError, normalizeEducationForm, educationSentValue, EDUCATION_RULE_KEYS } from './educationRecordRules.js';
import { ArchivedNote } from './ArchivedRecordsSection.jsx';
import { IconLock } from './employeeExport.jsx';
import { IconChevronRight } from './employeesIcons.jsx';
import { axisValueLabel } from './jobAxis.js';
import ModalShell from '../shared/ModalShell.jsx';
import Button from '../shared/Button.jsx';
import { CsvDropZone } from './kit/CsvImportParts.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import { AlertCircleGlyph, CheckGlyph, CloseGlyph, CrownGlyph, PlusGlyph } from '../shared/lineIcons.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import Select from '../shared/Select.jsx';
import { isMoneyCellText } from './inviteCsv.js';
import { resolveKoreanParticles } from '../shared/koreanParticle.js';
import { appFailureText, failureText } from '../shared/notifiedFailure.js';

/* 시트에서 함께 옮겨 온 토큰 — 이 폴더의 다른 캔버스와 같은 값이다. */
const T = {
  font: 'var(--font-family-body)',
  bg: '#F8FAFC',
  card: '#fff',
  border: '#E2E8F0',
  bl: '#F1F5F9',
  text: '#0F172A',
  sub: '#64748B',
  muted: '#94A3B8',
  accent: '#4F6AF5',
};


const fmtKRW = (v) => {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(String(v).replace(/[^0-9]/g, ''));
  return Number.isFinite(n) && n > 0 ? '₩' + n.toLocaleString('ko-KR') : '';
};


/**
 * 연봉(이력) 아이콘. 통화 글리프 `₩` 를 아이콘 자리에 쓰면 폰트에 따라 굵기·폭이
 * 달라지고 fontSize 로만 크기가 정해져 옆 아이콘과 광학 크기가 안 맞는다.
 * 지폐 도형으로 그려 다른 인라인 SVG 와 같은 24 그리드·같은 stroke 를 쓴다.
 */
export function IconSalary({ size = 14 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden focusable={false} style={{ display: 'block', flexShrink: 0 }}
    >
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 12h.01" />
      <path d="M18 12h.01" />
    </svg>
  );
}

/** 일괄 적용 완료 표시. `✓`(U+2713) 는 폰트마다 굵기가 달라 배지 안에서 튄다. */
export function IconCheck({ size = 13 }) {
  return (
    <CheckGlyph size={size} focusable={false} style={{ display: 'block', flexShrink: 0 }} />
  );
}

/** 더하기. `+` 글리프는 폰트마다 두께·수직 중심이 달라 버튼 라벨 옆에서 흔들린다. */
export function IconPlusSmall({ size = 12 }) {
  return (
    <PlusGlyph size={size} focusable={false} style={{ display: 'block', flexShrink: 0 }} />
  );
}

/** 모달 닫기. `✕`(U+2715) 는 폰트마다 두께·중심이 달라 버튼 안에서 흔들린다. */
export function IconClose({ size = 16 }) {
  return (
    <CloseGlyph size={size} focusable={false} style={{ display: 'block', flexShrink: 0 }} />
  );
}

// members prop → 내부 편집 row 로 매핑(빈 값 정규화).

/* ── 대표(CEO) ────────────────────────────────────────────
 * 왕관은 이모지(👑)가 아니라 인라인 SVG 다 — OS·폰트마다 모양이 달라지고
 * color 를 상속하지 않아 배지 안에서 혼자 튄다.
 * ---------------------------------------------------------- */
export function IconCrown({ size = 13 }) {
  return (
    <CrownGlyph size={size} focusable={false} style={{ display: 'block', flexShrink: 0 }} />
  );
}

/**
 * 이름 옆 대표 배지. `isCeo` 하나만 근거로 삼는다 — 권한이 대표(superuser)라거나
 * 직책 문자열이 '대표'라는 것만으로는 붙지 않는다(정책 §2).
 * 라벨은 로케일에 따라 '대표'(2자)↔'CEO' 로 길이가 흔들리므로 고정폭을 주지 않고
 * 안쪽 패딩 + nowrap 으로 감싼다.
 */
export function CeoBadge({ label }) {
  return (
    <span
      title={label}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0,
        boxSizing: 'border-box', padding: '1px 6px 1px 4px', borderRadius: 99,
        background: '#FFFBEB', border: '1px solid #FDE68A', color: '#B45309',
        fontSize: 10, fontWeight: 700, lineHeight: 1.5, whiteSpace: 'nowrap',
      }}
    >
      <IconCrown size={11} />
      {label}
    </span>
  );
}


/** 대표 지정/해제 확인 모달 — 정책 §4-A. 실패해도 닫지 않고 인라인 에러를 띄운다.
   `otherCeoNames` — 이 사람 말고 지금 대표들의 이름(지정한 차례). 공동대표(pivit-work PW-3698 · 정책 v1.8 §4-A 덧붙임)면
   지정 창은 «함께 대표가 됩니다», 해제 창은 «남은 대표 …이 그대로 섭니다»로 바뀐다. */
/* `onOpenFieldOptions` — 직책 옵션에 '대표'가 없을 때 [조직 설정 →] 으로 그 값을 더하는 화면을 연다
   (screen-admin-ceo-assign.policy §4-A). 미주입이면 사유 글만 남는다. */
export function CeoConfirmModal({ row, mode, otherCeoNames = [], labels, positionOptions = [], onConfirm, onClose, onOpenFieldOptions }) {
  const L = labels || {};
  const assigning = mode === 'assign';
  // 체크박스는 isCeo 와 독립된 컬럼을 함께 설정할 뿐, 자동 연동이 아니다.
  const [alsoSetJobPosition, setAlsoSetJobPosition] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const checkId = useId();

  if (!row) return null;
  const name = row.name || '';
  // 조직 설정에서 '대표' 직책 옵션을 지웠으면 직책 체크박스를 쓸 수 없다(§4-A).
  const ceoPositionLabel = L.ceoPositionValue || '대표';
  const positionAvailable =
    positionOptions.length === 0 || positionOptions.includes(ceoPositionLabel);

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm({ alsoSetJobPosition: alsoSetJobPosition && positionAvailable });
      onClose();
    } catch (e) {
      setError(failureText(e, L.ceoErrorGeneric || '처리하지 못했습니다. 다시 시도해 주세요.'));
    } finally {
      setBusy(false);
    }
  }

  // 네모는 공용 `Checkbox`(제품색 16px · PW-1936), 글씨는 `htmlFor` 로 이어 눌러도 켜진다.
  // [PW-2042] 매니저 지정 창의 선택 카드 모양 — 켜면 흰 바탕 + 초록 테두리.
  const checkbox = (checked, onChange, label, disabled, hint) => (
    <div
      className={`adm-choice-card${checked ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
      data-testid="ceo-position-card"
    >
      <Checkbox
        id={checkId} checked={checked} disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        style={{ cursor: disabled ? 'not-allowed' : 'pointer', marginTop: 4 }}
      />
      <label htmlFor={checkId} className="adm-choice-card-label">
        {label}
        {hint && <span className="adm-choice-card-hint">{hint}</span>}
      </label>
    </div>
  );

  // «A님과» · 둘 이상이면 «A님 외 N명과» — 조사는 이름 조각 문구 안에 둔다(이름 자리 바로 뒤에 조사를 박지 않는다 · pivit-work koreanParticle).
  // 이 사람은 캔버스가 id 로 이미 뺐다 — 이름으로 다시 거르면 같은 이름의 공동대표가 빠진다.
  const others = otherCeoNames.filter(Boolean);
  const namesOf = (one, many) => (others.length === 1
    ? one.replace('{name}', others[0])
    : many.replace('{name}', others[0]).replace('{count}', String(others.length - 1)));
  const othersWith = others.length ? namesOf(L.ceoNameOneWith || '{name}님과', L.ceoNameManyWith || '{name}님 외 {count}명과') : '';
  const othersSubj = others.length ? namesOf(L.ceoNameOneSubj || '{name}님이', L.ceoNameManySubj || '{name}님 외 {count}명이') : '';
  const coCeo = others.length > 0;

  const title = assigning
    ? (L.ceoAssignTitle || '{name}님을 대표로 지정합니다').replace('{name}', name)
    : (L.ceoReleaseTitle || '{name}님의 대표 지정을 해제합니다').replace('{name}', name);

  // 껍데기는 공용 창 틀(ModalShell · PW-836). 처리 중(busy)에는 Esc·막·닫기 X 를 받지 않는다 —
  // 요청은 이미 나갔으므로 닫혀서 「아무 일도 없었다」로 읽히면 안 된다.
  return (
    <ModalShell
      title={title}
      // [PW-2042] 첫 줄은 창 부제로 — 지정 창만. 해제 창 설명은 길어 본문에 둔다.
      description={assigning
        ? (coCeo
          ? (L.ceoAssignBodyCo || '이 구성원도 조직도의 최상위에 함께 섭니다.')
          : (L.ceoAssignBody || '이 구성원이 조직도의 최상위가 됩니다.'))
        : undefined}
      titleId="ceo-confirm-title"
      closeLabel={L.close || '닫기'}
      onClose={onClose}
      busy={busy}
      zIndex={9999}
      className="adm-shell"
      testId="ceo-confirm-modal"
      footer={
        <>
          <button
            type="button"
            className="tl-group-modal-btn tl-group-modal-btn-secondary"
            onClick={onClose}
            disabled={busy}
          >
            {L.cancel || '취소'}
          </button>
          <button
            type="button"
            className={`tl-group-modal-btn ${assigning ? 'tl-group-modal-btn-primary' : 'adm-btn-danger'}`}
            onClick={confirm}
            disabled={busy}
          >
            {assigning ? (L.ceoAssignConfirm || '대표로 지정') : (L.ceoReleaseConfirm || '해제')}
          </button>
        </>
      }
    >
      <div className="adm-shell-body">
        {/* 공동대표 — 지정은 지금 대표를 풀지 않는다(경고가 아니라 안내라 노란 상자를 쓰지 않는다 · 정책 v1.8 §4-A). */}
        {assigning ? (
          coCeo && (
            <div className="adm-modal-note" data-testid="ceo-with-note">
              {(L.ceoAssignWith || '{names} 함께 대표가 됩니다. 지금 대표의 지정은 그대로입니다.').replace('{names}', othersWith)}
            </div>
          )
        ) : (
          <div className="adm-modal-note" data-testid="ceo-release-body">
            {(coCeo
              ? (L.ceoReleaseBodyCo || '남은 대표 {names} 조직도 최상위에 그대로 섭니다. {name}님의 매니저는 소속 조직의 조직장으로 다시 계산됩니다. 권한과 직책은 자동으로 되돌리지 않습니다.')
              : (L.ceoReleaseBody || '대표 지정을 해제하면 조직도 최상위가 비어 가상 루트 노드로 표시됩니다. {name}님의 매니저는 소속 조직의 조직장으로 다시 계산됩니다. 권한과 직책은 자동으로 되돌리지 않습니다.'))
              .replace('{names}', othersSubj).replace('{name}', name)}
          </div>
        )}

        {assigning && checkbox(
          alsoSetJobPosition && positionAvailable,
          setAlsoSetJobPosition,
          resolveKoreanParticles((L.ceoAlsoSetJobPosition || "직책을 '{value}'(으)로 함께 변경").replace('{value}', ceoPositionLabel)),
          !positionAvailable,
          // 꺼졌을 때는 «대표 선택지가 없다 + 지정 뒤 직책 칸에서 고르는 길», 켜질 수 있을 때는 «이름 바꾸는 길» 회색 한 줄(PW-3557).
          positionAvailable
            ? (L.ceoPositionRenameHint || '직책 이름을 회사에 맞게 바꾸려면 조직 설정 › 직책에서 이름을 바꿔 주세요')
            : (L.ceoPositionMissing || "직책 선택지에 '대표'가 없어 직책은 바뀌지 않아요. 다른 이름(예: CEO)을 쓰는 회사는 지정한 뒤 구성원 목록에서 이 사람의 직책 칸을 눌러 골라 주세요."),
        )}
        {assigning && !positionAvailable && onOpenFieldOptions && (
          <button
            type="button"
            className="admin-emp-btn is-ghost is-sm"
            style={{ alignSelf: 'flex-start' }}
            onClick={onOpenFieldOptions}
            data-testid="ceo-position-go-field-options"
          >
            {L.ceoPositionGoSettings || '조직 설정'}
            <IconChevronRight size={14} />
          </button>
        )}

        {assigning && (
          <ul className="adm-modal-notes" data-testid="ceo-notes">
            <li className="adm-modal-note">{L.ceoNoteManager || '매니저가 없어지고 이후 매니저가 생기지 않습니다 (조직 최상위)'}</li>
            <li className="adm-modal-note">{L.ceoNoteRole || '권한은 바뀌지 않습니다. 권한 관리 화면에서 따로 조정하세요.'}</li>
            <li className="adm-modal-note is-hint">{L.ceoNoteHistory || '이 변경은 발령 이력에 기록됩니다.'}</li>
            {/* 대표는 핵심인재 «관리 · 전사»를 갖는다 — 대표가 이미 있으면 그 권한은 그대로이고 이 사람에게도 생긴다(정책 §4-A). */}
            {/* 앱이 이 줄 문구를 빈 글자('')로 넘기면 줄을 그리지 않는다 — 핵심인재를 쓸 수 없는 회사(TC-ADM-821 · PW-3580). 넘기지 않으면(undefined) 예시 문구. */}
            {(coCeo ? L.ceoNoteTalentCo : L.ceoNoteTalent) !== '' && (
              <li className="adm-modal-note" data-testid="ceo-talent-note">
                {(coCeo
                  ? (L.ceoNoteTalentCo || '핵심인재 관리 권한이 {name}님에게도 생깁니다')
                  : (L.ceoNoteTalent || '핵심인재 관리 권한도 {name}님에게 옮겨 갑니다')).replace('{name}', name)}
              </li>
            )}
          </ul>
        )}

        {error && (
          <div data-testid="ceo-modal-error" className="adm-modal-error" role="alert">
            {error}
          </div>
        )}
      </div>
    </ModalShell>
  );
}


// ── HR 모달 표시 헬퍼(모듈 레벨 — render 내 컴포넌트 생성 금지) ──
/** `{ code: 라벨 }` 을 select 선택지로. 소비자가 라벨을 안 넘기면 선택지가 없다. */
const optionsOf = (map) => Object.entries(map || {}).map(([value, label]) => ({ value, label }));
/** 코드값을 라벨로 — 라벨이 없으면 코드를 그대로 둔다(서버가 이미 라벨을 줬을 수 있다). */
const codeLabel = (map, code) => (code && map && map[code]) || code;
/* [PW-2042] 섹션 이름은 1on1·매니저 섹션 제목 18px 굵게, 개수는 초록 딱지(0이면 회색 알약).
   클래스는 admin.css 「PW-2042」. `count` 를 안 넘기면 딱지 없이 이름만. */
/* 구성원 상세 페이지 읽기(HrProfileInline · 고칠 수 없을 때)는 목록 묶음을 «이름표 · 값» 한 줄 칸으로 그린다 —
   개수는 딱지가 아니라 이름표 옆 글자(디자이너 프로필 창 .profile-row-count · PW-2895). 창과 수정 중에는 종전 딱지. */
const HrRowLook = createContext(false);
/* 구성원 상세 «HR 기록» 탭 읽기에서 목록 묶음(학력 · 경력 · 자격증 · 교육 이수 · 부양가족 · 증빙서류)마다
   줄 아래에 두는 «추가 · 삭제는 [수정]에서 할 수 있어요» — 수정 중의 `×` · 추가 칸 자리(TC-ADM-553 ⑥ ·
   기획 시안 admin-app.jsx 기록 목록 · pivit-work PW-3012). 값이 없으면(창 · 수정 중 · 다른 탭) 그리지 않는다. */
const HrReadHint = createContext(null);
function HrSection({ title, count, children }) {
  const rowLook = useContext(HrRowLook);
  const readHint = useContext(HrReadHint);
  const isRow = rowLook && count != null;
  return (
    <section className={`adm-hr-section${isRow ? ' is-row' : ''}`}>
      {(title || count != null) && (
        <h3 className="adm-hr-section-title">
          {title}
          {count != null && (rowLook ? (
            <span className={`adm-hr-row-count${count > 0 ? '' : ' is-zero'}`} data-testid="hr-section-count">{count}</span>
          ) : (
            <StatusBadge className={count > 0 ? 'adm-count-chip' : 'adm-meta-pill'} data-testid="hr-section-count">{count}</StatusBadge>
          ))}
        </h3>
      )}
      {isRow && readHint ? (
        <div className="adm-hr-row-body">
          {children}
          <p className="adm-hr-read-hint" data-testid="hr-section-read-hint">{readHint}</p>
        </div>
      ) : children}
    </section>
  );
}
function HrPair({ k, v }) {
  const empty = v == null || v === '';
  return (
    <div className="adm-hr-pair">
      <span className="adm-hr-pair-k">{k}</span>
      <span className={`adm-hr-pair-v${empty ? ' is-empty' : ''}`}>{empty ? '' : v}</span>
    </div>
  );
}
/**
 * 기록 한 줄의 글 — 첫 토막(학교 · 회사 · 과정 이름)과 나머지(« · »로 이은 설명)를 나눠 둔다.
 * 창에서는 그대로 한 줄로 이어 보이고(사이 « · » 도 글자로 남는다), 구성원 상세 페이지 읽기에서는
 * 이름 진하게 + 아래 작은 설명 두 줄로 보인다(PW-2895 시안 · admin.css «상세 페이지 기록 목록»).
 */
function HrCardText({ text }) {
  const [head, ...rest] = String(text ?? '').split(' · ');
  return (
    <span className="adm-hr-card-text">
      <span className="adm-hr-card-title">{head}</span>
      {rest.length > 0 && <span className="adm-hr-card-sep"> · </span>}
      {rest.length > 0 && <span className="adm-hr-card-sub">{rest.join(' · ')}</span>}
    </span>
  );
}
/** 열람이 막힌 자리의 한 줄 «열람 권한 없음» — 직급 제한(pivit-work PW-3556)의 모양 하나를 상세의 모든 칸 · 목록이 같이 쓴다 (PW-4308).
    `besideLabel` — 칸 이름이 왼쪽 첫 줄에 맞춰 선 읽기 줄에서, 상자 안 글이 그 이름과 같은 줄에 서게 안쪽 여백만큼 당긴다 */
export function RestrictedNote({ text, testId, besideLabel = false }) {
  return (
    <span style={{ display: 'block', flex: 1, width: '100%', boxSizing: 'border-box', fontSize: 'var(--font-size-text-sm)', fontWeight: 500, lineHeight: '20px', marginBlock: besideLabel ? 'calc(var(--spacing-sm) * -1)' : undefined, padding: 'var(--spacing-sm) var(--spacing-md)', borderRadius: 'var(--radius-sm)', border: `1px dashed ${T.border}`, background: T.bg, color: 'var(--text-secondary)' }} data-testid={testId}>
      {text || '열람 권한 없음'}
    </span>
  );
}
/**
 * 퇴사가 확정돼 따로 보관한 칸의 자리 (PW-1429 · 퇴사 처리 정책서 v1.19 §3-C 「옮긴 칸 자리」).
 * 빈 입력창으로 두면 «입력 안 함»으로 읽혀 HR 이 다시 넣는다 — 그래서 고칠 수 없는 칸으로 한 줄을 둔다.
 * `restricted` — 열람이 막힌 칸(PW-3556)에도 같은 한 줄을 쓴다. 꼭 읽을 글이라 흐린 회색이 아니라 보조 글 색.
 */
function HrArchivedPair({ k, text, testId = 'hr-archived-note', restricted = false }) {
  return (
    <div className="adm-hr-pair" style={{ alignItems: 'center' }} data-testid={testId}>
      <span className="adm-hr-pair-k">{k}</span>
      {/* 옮긴 자리는 연봉 · 평가 이력 자리와 같은 한 모양(ArchivedNote)으로 (pivit-work PW-4139) */}
      {restricted ? (
        <RestrictedNote text={text} />
      ) : (
        <div style={{ flex: 1, minWidth: 0 }}><ArchivedNote text={text} testId="hr-archived-note-text" /></div>
      )}
    </div>
  );
}
/** 줄 목록(경력 · 자격증 · 교육 · 부양가족 · 서류)이 통째로 옮겨진 묶음 — 줄도 [추가]도 없이 제목과 한 줄만 (pivit-work PW-4139) */
function HrArchivedSection({ title, text }) {
  return (
    <HrSection title={title}>
      <ArchivedNote text={text} testId="hr-archived-note" />
    </HrSection>
  );
}
/** 줄 목록이 통째로 열람이 막힌 묶음 — 목록 · [추가] · 읽기 안내 없이 제목과 «열람 권한 없음» 한 줄만 (pivit-work PW-4308) */
function HrRestrictedSection({ title, text }) {
  return (
    <HrReadHint.Provider value={null}>
      <HrSection title={title}>
        <RestrictedNote text={text} testId="hr-restricted-note" />
      </HrSection>
    </HrReadHint.Provider>
  );
}
/**
 * 보는 사람에게 열람이 막혀 서버가 응답에서 거둔 칸 이름(`restrictedFields` — 직급이 낮은 조직장이 더 높은 구성원을 볼 때의
 * 생년월일·학력). 빈칸·빈 목록으로 그리면 «미입력»으로 읽히고, 입력 칸을 열면 쳐도 서버가 거부한다 —
 * 그래서 보관한 칸처럼 값 대신 고칠 수 없는 한 줄로 둔다(pivit-work PW-3556 · spec-access-control §4-2 «값 자리에 열람 권한 없음»).
 * 접근 권한 역할로 들어온 사람에게는 역할에서 끈 섹션의 칸과 병역 · 장애 · 보훈 · 부양가족 · 증빙서류도 온다(pivit-work PW-4308).
 */
function restrictedFieldsOf(data) {
  return new Set(Array.isArray(data?.restrictedFields) ? data.restrictedFields : []);
}
/**
 * 보는 사람에게 칸째 닫혀 서버가 응답에서 뺀 칸 이름(`closedFields` — 대표(👑)에게도 열지 않는 주민등록번호 · 병역 · 장애 · 보훈 ·
 * 부양가족 · 증빙서류, pivit-work PW-3583 · spec-access-control §6-1). 빈 값으로 그리면 «미입력» · «아니오» · «0명»으로 읽힌다 —
 * 주민등록번호는 잠금 사유 한 줄, 나머지는 칸째 그리지 않는다. 없으면 종전 그대로.
 */
function closedFieldsOf(data) {
  return new Set(Array.isArray(data?.closedFields) ? data.closedFields : []);
}
function HrList({ items, render, empty }) {
  if (items.length === 0) {
    return <p className="adm-hr-empty">{empty}</p>;
  }
  return (
    <div className="adm-hr-list">
      {items.map((it, i) => (
        <div key={it.id ?? i} className="adm-hr-card"><span className="adm-hr-card-text">{render(it)}</span></div>
      ))}
    </div>
  );
}

/**
 * HR 기록 창의 추가 칸 — 보상 이력 창 «보상 이력 추가»와 같은 흰 카드(얇은 테두리·진한 제목·36px 칸·36px 버튼).
 * 늘 열린 입력 칸 + 아래 버튼 줄 구조는 그대로다. 오류는 빨간 아이콘 줄로 버튼 줄 아래 (pivit-work PW-2693 · 커트 ④).
 * `title` 이 없으면 제목 줄을 두지 않는다(복리후생 — 묶음 제목 바로 아래가 곧 입력 칸이다).
 */
function HrAddCard({ title, testId, error, status, actions, children }) {
  return (
    <section className="adm-hr-add" data-testid={testId}>
      {title && <h4 className="adm-hr-add-title">{title}</h4>}
      <div className="adm-hr-add-fields">{children}</div>
      <div className="adm-hr-add-actions">
        {status}
        {actions}
      </div>
      {error && (
        <div className="adm-hr-add-error" role="alert">
          <AlertCircleGlyph size={14} />
          {error}
        </div>
      )}
    </section>
  );
}

// ── HR 기록 모달 (읽기 전용) ──────────────────────────────
// 어드민(HR)이 구성원의 신원·가족·부양가족·학력·경력·자격증·증빙을 조회한다.
// 편집은 향후(admin EditPanel) — 현재는 표출 전용. 입력은 본인 내 설정에서.
/**
 * 신원 정보 편집 필드 — 값이 없어도 입력할 수 있어야 한다.
 * 성별·국적은 본인 프로필에서 잠긴 인사 정보라(PW-25) 여기가 유일한 입력 경로다.
 */
/**
 * 주소 다섯 칸을 읽기용 한 줄로 잇는다 (PW-920).
 *
 * 저장은 다섯 칸이고 한 줄은 **읽을 때만** 만든다 — 같은 값이 두 모양으로 남으면
 * 한쪽만 고쳐졌을 때 어느 쪽이 맞는지 판정할 수 없다.
 */
function joinAddressLine(address) {
  if (!address || typeof address !== 'object') return address ?? '';
  const line = [address.region, address.line2, address.line1].filter(Boolean).join(' ');
  const head = address.postalCode ? `[${address.postalCode}]` : '';
  const tail = address.country ? `(${address.country})` : '';
  return [head, line, tail].filter(Boolean).join(' ');
}

/* HrEditPair 칸 바로 아래 사유. 칸 줄과 같은 이름 칸 자리를 둬 칸 왼쪽 끝에서 시작한다. */
function HrEditPairError({ children }) {
  return (
    <div role="alert" style={{ display: 'flex', gap: 'var(--spacing-md)', fontSize: 12, paddingTop: 'var(--spacing-xxs)', color: 'var(--text-error-primary)' }}>
      <span className="adm-hr-pair-k" aria-hidden="true" />
      <span style={{ flex: 1, minWidth: 0 }}>{children}</span>
    </div>
  );
}

/* HrEditPairError 와 같은 자리(이름 칸 아래 · 칸 왼쪽 끝에서 시작)의 회색 안내 · 버튼 줄 — 글씨는 구성원 창 칸 아래 안내(.admin-emp-manager-note) */
function HrEditPairNote({ children, testId }) {
  return (
    <div style={{ display: 'flex', gap: 'var(--spacing-md)', paddingTop: 'var(--spacing-xxs)' }}>
      <span className="adm-hr-pair-k" aria-hidden="true" />
      <span className="admin-emp-manager-note" style={{ flex: 1, minWidth: 0 }} data-testid={testId}>{children}</span>
    </div>
  );
}

/* 실제 지급 식대(월) — 0 이상 정수 · 비움은 «값 없음»(0원과 다르다). 서버 `moneyDigits` 와 같은 판정(공백·₩·끝 «원»은 걷는다). */
const MEAL_ALLOWANCE_HINT = '연봉에 포함된 월 식대입니다. 없으면 0을 넣습니다. 계약서의 ‘월 식비’ · ‘월 기본급’에 쓰입니다.';
function mealAllowanceInvalid(value) {
  const text = String(value ?? '').replace(/[\s₩]|원$/g, '');
  return text !== '' && !isMoneyCellText(text);
}

/**
 * 1일 소정근로시간 (pivit-work PW-3190 · admin-spec §3.2.2 «PW-3190 · PW-3194») — 값은 분 · null 이면 회사 1일 근무시간.
 * 두 칸 → 분: 둘 다 비면 «비움»(null) · 시간만이면 0분 · 분만이면 0시간 · 분은 0 ~ 59 · 합은 0분보다 길고 24시간까지.
 * 앱 `lib/dailyWorkMinutes.ts` · 서버 검사와 같은 판정이다.
 */
export const DAILY_WORK_MINUTES_MAX = 1440;
export function parseDailyWorkParts(hours, minutes) {
  const h = String(hours ?? '').trim();
  const m = String(minutes ?? '').trim();
  if (h === '' && m === '') return { ok: true, minutes: null };
  if ((h !== '' && !/^\d+$/.test(h)) || (m !== '' && !/^\d+$/.test(m))) return { ok: false };
  const mn = m === '' ? 0 : Number(m);
  if (mn > 59) return { ok: false };
  const total = (h === '' ? 0 : Number(h)) * 60 + mn;
  if (total <= 0 || total > DAILY_WORK_MINUTES_MAX) return { ok: false };
  return { ok: true, minutes: total };
}
/** 분 → 두 칸 글자. 0분이면 분 칸은 비운다. */
export function splitDailyWorkMinutes(minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes)) return { hours: '', minutes: '' };
  const m = minutes % 60;
  return { hours: String(Math.floor(minutes / 60)), minutes: m === 0 ? '' : String(m) };
}
/** 읽기 값 — «6시간» · «6시간 30분» · «30분», 비면 빈 글(PW-3476). 단위 낱말은 칸 이름표(시간 · 분)를 쓴다. */
export function dailyWorkText(D, minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hu = D?.hours || '시간';
  const mu = D?.minutes || '분';
  return [h > 0 ? `${h}${hu}` : '', m > 0 ? `${m}${mu}` : ''].filter(Boolean).join(' ');
}

/**
 * 기산일 칸 아래 안내 (pivit-work PW-2460 · admin-spec §3.2.10 «PW-2418» ① · 시안 admin-app.jsx 기산일 Field).
 * 비어 있으면 입사일을 따른다는 것을 늘 보이고, 값이 있으면 [비우기 — 입사일 따르기],
 * 값이 입사일과 다르면 «입사일과 다릅니다 …» — 입사일을 고쳐도 휴가가 왜 그대로인지 담당자가 알아보게.
 * 칸은 구성원 창 «입사일» 바로 아래에 있다(pivit-work PW-2418) — 이 창에는 두지 않는다.
 */
export const isoDay = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');

export function serviceStartHintText(L, serviceStartDate, hireDate) {
  const about = L.hrServiceStartAbout || '연차·퇴직금 산정 기준일. 그룹 입사일이나 재입사자의 이전 근속처럼 따로 정할 때만 넣습니다.';
  const [own, hire] = [isoDay(serviceStartDate), isoDay(hireDate)];
  const tail = !own
    ? hire
      ? (L.hrServiceStartFollows || '비어 있으면 입사일({date})을 따릅니다').replace('{date}', dayInText(hire))
      : L.hrServiceStartFollowsNoHire || '비어 있으면 입사일을 따릅니다'
    : hire && own !== hire
      ? (L.hrServiceStartDiffers || '입사일({date})과 다릅니다. 그룹 입사일이나 재입사자의 이전 근속이 아니면 비워 두세요').replace('{date}', dayInText(hire))
      : '';
  return tail ? `${about} ${tail}` : about;
}

/**
 * `card` — 추가 칸(.adm-hr-add) 안의 줄. 칸 높이·글씨는 그 카드의 클래스가 정한다(36px 흰 칸 · pivit-work PW-2693).
 * 안 주면 지금 그대로(신원·인사 편집 줄).
 */
function HrEditPair({ k, value, onChange, type = 'text', date = false, options, clearable = true, inputMode, startView, max, today, disabled = false, placeholder, card = false, maxLength, children }) {
  const fieldStyle = card ? undefined : { flex: 1, height: 30, fontSize: 12 };
  /* `children` — 입력칸 한 개 대신 그 자리에 놓을 칸들(1일 소정근로시간의 시간 · 분 두 칸 · pivit-work PW-3190) */
  const parts = (
    <>
      <span className="adm-hr-pair-k">{k}</span>
      {children ?? (options ? (
        <Select
          className="admin-emp-input"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          aria-label={k}
          disabled={disabled}
          style={fieldStyle}
        >
          {clearable && <option value="" />}
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      ) : date ? (
        /* 기본 날짜 칸은 영어 브라우저에서 09/29/2026 으로 보인다 (PW-793) */
        <DateInput
          className="admin-emp-input"
          value={value ?? ''}
          onChange={onChange}
          aria-label={k}
          startView={startView}
          max={max}
          today={today}
          style={fieldStyle}
        />
      ) : (
        <input
          className="admin-emp-input"
          type={type}
          inputMode={inputMode}
          placeholder={placeholder}
          maxLength={maxLength}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          aria-label={k}
          disabled={disabled}
          style={fieldStyle}
        />
      ))}
    </>
  );
  if (card) return <div className="adm-hr-add-pair">{parts}</div>;
  return (
    <div style={{ display: 'flex', gap: 8, fontSize: 12, padding: '3px 0', alignItems: 'center' }}>
      {parts}
    </div>
  );
}

/**
 * HR 기록 모달의 신원·인사 편집 필드. 렌더와 dirty 판정이 **같은 목록**을 본다 —
 * 갈라지면 값을 고쳐도 저장 버튼이 계속 비활성인 채로 남는다.
 * 수습 종료일·휴직 기간·병역은 PW-178 에서 더해졌다(대량 메시지 발송 대상 조건의
 * 저장 자리이며, 이 모달이 유일한 입력 경로다).
 */
const HR_IDENTITY_FIELDS = [
  'personalEmail',
  'birthDate',
  'gender',
  'nationality',
  'probationEndDate',
  'leaveStartDate',
  'leaveEndDate',
  'militaryService',
  /* ── 장애·보훈 (W62 · admin-spec §3.2.2 · T3) ── */
  'hasDisability',
  'disabilityInfo',
  'isVeteranFamily',
  /* ── 인사 정보 25칸 (PW-920 · 코어 §1-3-g) ── */
  'lastName',
  'serviceStartDate',
  'firstHireDate',
  'employmentTypeStartDate',
  'lastWorkingDate',
  'isRehire',
  'workSchedule',
  'payType',
  'payCycle',
  'targetBonus',
  'targetBonusStart',
  'targetBonusEnd',
  'bankName',
  'bankAccount',
  'contractOvertime',
  'contractHoliday',
  'contractNight',
  'mealAllowance',
  /* 주소는 다섯 칸이다. 묶음(객체)으로 비교하면 참조가 달라 늘 «고쳤다»가 된다. */
  'addressPostalCode',
  'addressRegion',
  'addressDistrict',
  'addressDetail',
  'addressCountry',
];

/**
 * 서버가 주는 모양 → 화면이 쓰는 납작한 칸 (PW-920).
 *
 * 주소와 포괄 계약 시간은 묶음으로 오는데, 화면은 칸마다 하나씩 그린다. 묶음을 그대로
 * draft 에 두면 「고쳤나」 판정이 참조 비교가 되어 저장 버튼이 늘 켜진 채로 남는다.
 */
/** 마지막 출근일이 퇴사일보다 늦은가 — 둘 다 있을 때만 본다. 날짜 앞 10자로 견준다. */
function lastWorkingDateAfterTermination(lastWorkingDate, row) {
  const ymd = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');
  const last = ymd(lastWorkingDate);
  const end = ymd(row?.terminationDate);
  /* 재직자의 입사일보다 앞선 퇴사일은 앞 재직의 것이라 견주지 않는다 (pivit-work PW-4506) */
  if (row?.employmentStatus !== 'terminated' && end && end < ymd(row?.hireDate)) return false;
  return Boolean(last && end && last > end);
}

/**
 * 마지막 출근일이 입사일보다 앞선가 — 같은 날은 된다 (pivit-work PW-4517). 서버 `lastWorkingDateProblem` 과 같은 판정이다.
 * 이번에 두 날짜 중 하나를 바꿨을 때만 본다 — 이미 어긋나게 저장된 사람의 다른 칸 저장을 막지 않는다.
 * 재직자에게 남은 앞 재직의 마지막 출근일은 입사일을 바로잡을 때 견주지 않는다.
 */
function lastWorkingDateBeforeHire(next, saved, row) {
  const ymd = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');
  const [last, hire, lastWas, hireWas] = [next.lastWorkingDate, next.hireDate, saved.lastWorkingDate, saved.hireDate].map(ymd);
  if (!last || !hire || last >= hire) return false;
  if (last !== lastWas) return true;
  if (hire === hireWas) return false;
  return row?.employmentStatus === 'terminated' || !hireWas || lastWas >= hireWas;
}

/**
 * 재입사자의 최초 입사일은 입사일보다 앞이어야 한다 (admin-spec §3.2.2) — 같은 날도 안 된다.
 * 서버 `rehireDateProblem` 과 같은 판정이다. 날짜가 하나라도 비면 판정하지 않는다(아직 다 안 넣었다).
 * 입사일은 이 창이 아니라 구성원 창에서 고치므로 그 창이 넘긴 행의 값과 견준다.
 */
function rehireFirstHireNotBefore(isRehire, firstHireDate, hireDate) {
  if (!isRehire) return false;
  const ymd = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');
  const first = ymd(firstHireDate);
  const hire = ymd(hireDate);
  return Boolean(first && hire && first >= hire);
}

function flattenIdentity(identity) {
  const a = identity.address ?? {};
  const c = identity.contractHours ?? {};
  return {
    ...identity,
    addressPostalCode: a.postalCode ?? '',
    addressRegion: a.region ?? '',
    addressDistrict: a.line2 ?? '',
    addressDetail: a.line1 ?? '',
    addressCountry: a.country ?? '',
    contractOvertime: c.overtime ?? '',
    contractHoliday: c.holiday ?? '',
    contractNight: c.night ?? '',
    /* 계좌번호는 원래 값이 오지 않는다 — 「들어 있나」만 온다. 빈 칸으로 시작하고,
       손대지 않으면 보내지 않아 서버 값이 그대로 남는다. */
    bankAccount: '',
  };
}

/** 화면의 납작한 칸 → 서버가 받는 모양. */
function shapeIdentityForSave(draft) {
  const out = { ...draft };
  out.address = {
    postalCode: draft.addressPostalCode,
    region: draft.addressRegion,
    line2: draft.addressDistrict,
    line1: draft.addressDetail,
    country: draft.addressCountry,
  };
  /* 숫자가 아닌 글자가 남아 있으면 NaN 이 되고, JSON 에서 null 로 바뀌어 「지운다」로 읽힌다
     (PW-1058 — 「10시간」이 기존 값을 지웠다). 칸이 숫자만 받게 걸러 두지만, 그래도 섞여
     오면 글자 그대로 보내 서버가 거절하게 둔다. */
  const num = (v) => {
    const raw = String(v ?? '').trim();
    if (raw === '') return undefined;
    return /^\d+$/.test(raw) ? Number(raw) : raw;
  };
  const hours = {
    overtime: num(draft.contractOvertime),
    holiday: num(draft.contractHoliday),
    night: num(draft.contractNight),
  };
  out.contractHours =
    hours.overtime === undefined &&
    hours.holiday === undefined &&
    hours.night === undefined
      ? null
      : hours;
  /* 손대지 않은 계좌번호는 아예 보내지 않는다 — 빈 문자열을 보내면 「지운다」가 된다. */
  if (!String(draft.bankAccount ?? '').trim()) delete out.bankAccount;
  /* 티셔츠·주민번호는 본인이 넣는 칸이라 이 창에서 보내지 않는다(W62 · admin-spec §3.2.2·§3.2.9). */
  delete out.tshirtSize;
  delete out.nationalId;
  /* 장애 여부가 꺼지면 장애 정보도 비운다 — 꺼진 플래그 뒤에 등급이 남지 않게(서버도 같다). */
  if (!draft.hasDisability) out.disabilityInfo = null;
  for (const k of [
    'addressPostalCode', 'addressRegion', 'addressDistrict',
    'addressDetail', 'addressCountry',
    'contractOvertime', 'contractHoliday', 'contractNight',
  ]) delete out[k];
  return out;
}

/**
 * 병역 코드 → 라벨. 읽기 전용 표시에서 코드(`completed`)가 그대로 새어 나가지
 * 않게 한다. 목록에 없는 값은 그대로 통과시킨다(서버가 이미 라벨을 준 경우).
 */
function militaryLabel(value, options) {
  if (!value) return value;
  const list = options || MILITARY_OPTIONS;
  const hit = list.find((o) => o.value === value);
  return hit ? hit.label : value;
}

/**
 * 주민등록번호 줄 (W62 · admin-spec §3.2.9). 어드민은 **열람만** 한다 — 입력란이 없다.
 * 기본은 전체 마스킹이고, [보기]를 누르면 원래 값을 받아 이 창이 열려 있는 동안만 보인다
 * (누를 때마다 서버에 열람 기록이 남는다). 실패는 이 줄 안에 알린다.
 */
function HrNationalIdRow({ memberId, present, onReveal, labels }) {
  const L = labels || {};
  const [value, setValue] = useState(null);
  const [state, setState] = useState('idle');
  const label = L.hrNationalId || '주민등록번호';
  if (!present) {
    return <HrPair k={label} v={L.hrNationalIdEmpty || '미입력: 본인이 내 프로필에서 등록합니다'} />;
  }
  const reveal = () => {
    setState('loading');
    Promise.resolve(onReveal(memberId))
      .then((r) => {
        setValue(r?.nationalId ?? null);
        setState('idle');
      })
      .catch(() => setState('error'));
  };
  return (
    <div style={{ display: 'flex', gap: 8, fontSize: 12, padding: '3px 0', alignItems: 'center' }} data-testid="hr-national-id">
      <span className="adm-hr-pair-k">{label}</span>
      <span style={{ color: T.text, fontVariantNumeric: 'tabular-nums' }}>{value ?? '******-*******'}</span>
      {onReveal && value == null && (
        <button
          type="button"
          className="admin-emp-btn"
          onClick={reveal}
          disabled={state === 'loading'}
          data-testid="hr-national-id-reveal"
        >
          {L.hrNationalIdReveal || '보기'}
        </button>
      )}
      {state === 'error' && (
        <span style={{ fontSize: 11, color: '#DC2626' }} role="alert">
          {L.hrNationalIdRevealError || '불러오지 못했습니다. 다시 시도해 주세요.'}
        </span>
      )}
    </div>
  );
}

/**
 * 계좌번호 줄 (PW-1622 · admin-spec §3.2.3 「계좌번호 마스킹·열람 감사」).
 *
 * 계좌가 들어 있으면 기본은 끝 네 자리만(`●●●● 6789`) 읽기 전용으로 보인다. [보기]를 누르면
 * 전체 번호를 받아 고칠 수 있는 입력칸이 되고, 이 줄 아래에 «{이름}의 계좌번호 열람이 감사 로그에
 * 기록되었습니다.»가 뜬다(누를 때마다 서버에 열람 기록이 남는다). [가리기]·저장·창 닫기로 다시 가려진다.
 * 계좌가 없으면 빈 입력칸과 «등록된 계좌가 없습니다.» — 새 번호를 넣는다. 실패는 이 줄 안에 알린다.
 */
function HrBankAccountRow({ name, bankAccount, revealed, state, value, onChange, onReveal, onHide, labels, readOnly = false }) {
  const L = labels || {};
  const label = L.hrBankAccount || '계좌번호';
  const hint = { fontSize: 11, color: T.muted, padding: '2px 0 0 96px' };
  /* 읽기 (pivit-work PW-2797 구성원 상세 기본 모드) — 칸 없이 값만. [보기]로 연 번호도 글자로만 보인다. */
  if (readOnly && !bankAccount?.present) return <HrPair k={label} v="" />;
  if (readOnly && revealed) {
    return (
      <>
        <div style={{ display: 'flex', gap: 8, fontSize: 12, padding: '3px 0', alignItems: 'center' }} data-testid="hr-bank-account">
          <span className="adm-hr-pair-k">{label}</span>
          <span style={{ color: T.text, fontVariantNumeric: 'tabular-nums' }}>{value || ''}</span>
          <button type="button" className="admin-emp-btn" onClick={onHide} data-testid="hr-bank-account-hide">
            {L.hrBankAccountHide || '가리기'}
          </button>
        </div>
        <div style={hint} role="status" data-testid="hr-bank-account-audit">
          {(L.hrBankAccountRevealed || '{name}의 계좌번호 열람이 감사 로그에 기록되었습니다.').replace('{name}', name || '')}
        </div>
      </>
    );
  }
  if (!bankAccount?.present || revealed) {
    return (
      <>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <HrEditPair k={label} value={value} onChange={onChange} />
          </div>
          {revealed && (
            <button type="button" className="admin-emp-btn" onClick={onHide} data-testid="hr-bank-account-hide">
              {L.hrBankAccountHide || '가리기'}
            </button>
          )}
        </div>
        <div style={hint} role={revealed ? 'status' : undefined} data-testid={revealed ? 'hr-bank-account-audit' : undefined}>
          {revealed
            ? (L.hrBankAccountRevealed || '{name}의 계좌번호 열람이 감사 로그에 기록되었습니다.').replace('{name}', name || '')
            : (L.hrBankAccountEmpty || '등록된 계좌가 없습니다.')}
        </div>
      </>
    );
  }
  const masked = bankAccount.last4 ? `●●●● ${bankAccount.last4}` : '●●●●';
  return (
    <div style={{ display: 'flex', gap: 8, fontSize: 12, padding: '3px 0', alignItems: 'center' }} data-testid="hr-bank-account">
      <span className="adm-hr-pair-k">{label}</span>
      {/* 옆에 실패 안내가 붙어도 «●●●● 6789»가 두 줄로 꺾이지 않게 한 덩어리로 둔다 */}
      <span style={{ color: T.text, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{masked}</span>
      {onReveal && (
        <button
          type="button"
          className="admin-emp-btn"
          onClick={onReveal}
          disabled={state === 'loading'}
          data-testid="hr-bank-account-reveal"
        >
          {L.hrBankAccountReveal || '보기'}
        </button>
      )}
      {state === 'error' && (
        <span style={{ fontSize: 11, color: '#DC2626' }} role="alert">
          {L.hrBankAccountRevealError || '불러오지 못했습니다. 다시 시도해 주세요.'}
        </span>
      )}
    </div>
  );
}

/** 병역 기본 선택지. 소비자가 L.hrMilitaryOptions 로 로케일 라벨을 덮는다. */
const MILITARY_OPTIONS = [
  { value: 'completed', label: '군필' },
  { value: 'unfulfilled', label: '미필' },
  { value: 'exempted', label: '면제' },
  { value: 'serving', label: '복무중' },
  { value: 'not_applicable', label: '해당없음' },
];

// ── 방금 불러온 값 (pivit-work PW-2924 4회차) ──────────────────────────────────────
// 페이지 [취소]·[저장하기]는 key 를 바꿔 HR 칸을 새로 붙인다. 새로 붙은 읽기 화면이 다시 불러올 때까지
// 아무것도 못 보이면, [수정] 중 지운 줄이 몇 초 동안 «빠진 채»로 남아 보였다. 읽기로 붙을 때는 1분 안에
// 불러온 값으로 먼저 그리고, 다시 불러온 값으로 바꾼다. 수정 칸은 늘 새로 불러온 값에서 시작한다
// (오래된 값을 칸에 채우면 남이 바꾼 값을 덮어쓸 수 있다).
const RECENT_LOAD_MS = 60 * 1000;
// 칸은 «불러오는 함수»(scope · 호스트의 onLoadHrProfile)마다 따로 둔다 — 다른 화면·다른 시험이 같은 구성원 id 로 섞이지 않게
const recentLoads = new WeakMap();
function scopeOf(scope) {
  if (typeof scope !== 'function') return null;
  if (!recentLoads.has(scope)) recentLoads.set(scope, {});
  return recentLoads.get(scope);
}
function kindOf(c, kind) {
  if (!c[kind]) c[kind] = new Map();
  return c[kind];
}
function recentLoad(scope, kind, memberId) {
  const c = memberId ? scopeOf(scope) : null;
  const hit = c ? kindOf(c, kind).get(memberId) : null;
  return hit && Date.now() - hit.at < RECENT_LOAD_MS ? hit.value : null;
}
function rememberLoad(scope, kind, memberId, value) {
  const c = memberId && value ? scopeOf(scope) : null;
  if (c) kindOf(c, kind).set(memberId, { at: Date.now(), value });
}
/** 구성원 상세 페이지 패널도 같은 값을 쓴다 — 읽기로 다시 붙을 때 먼저 그릴 값 / 불러온 값 */
export const peekHrProfile = (scope, memberId) => recentLoad(scope, 'profile', memberId);
export const keepHrProfile = (scope, memberId, value) => rememberLoad(scope, 'profile', memberId, value);
export const keepHrTrainings = (scope, memberId, value) => rememberLoad(scope, 'trainings', memberId, Array.isArray(value) ? value : null);
export const keepHrBenefits = (scope, memberId, value) => rememberLoad(scope, 'benefits', memberId, value && typeof value === 'object' ? value : null);
/*
  «넘겨받기 표시» — 위 칸은 [취소]·저장 뒤 다시 붙을 때만 쓴다(pivit-work PW-2924 6회차 적대적 리뷰 · 정책서 §4
  «불러오는 중 | 페이지에 들어올 때 · 이전/다음»). [취소]·저장이 표시를 걸고, 상세 페이지가 붙으며 표시가 없으면 칸을 비운다.
  같은 붙음 안의 탭 바꾸기는 칸을 그대로 쓴다.
*/
const HANDOFF_ARM_MS = 10 * 1000;
const armedLoads = new WeakMap();
/* 들어올 때 · 이전/다음 · 목록으로 — 상세 페이지가 사람을 바꿀 때마다 올린다. 넘겨준 값은 같은 회차 안에서만 쓴다
   (붙자마자 지우면 저장 뒤 목록 다시 받기로 패널이 한 번 더 붙을 때 받을 값이 없었다 · 6회차 브라우저 확인 66) */
let handoffEpoch = 0;
export const bumpHandoffEpoch = () => { handoffEpoch += 1; };
export const currentHandoffEpoch = () => handoffEpoch;
export function armLoad(scope, memberId) {
  if (typeof scope !== 'function' || !memberId) return;
  if (!armedLoads.has(scope)) armedLoads.set(scope, new Map());
  armedLoads.get(scope).set(memberId, { at: Date.now(), epoch: handoffEpoch });
}
/** 상세 페이지가 붙을 때 — 넘겨받은 것이 아니면(들어올 때 · 이전/다음) 칸을 비운다. 넘겨받았으면 표시만 쓴다(한 번) */
export function settleLoadOnEnter(scope, memberId) {
  if (typeof scope !== 'function' || !memberId) return;
  const arm = armedLoads.get(scope)?.get(memberId);
  if (!arm || arm.epoch !== handoffEpoch || Date.now() - arm.at >= HANDOFF_ARM_MS) forgetLoad(scope, memberId, { hard: true });
}
export function disarmLoad(scope, memberId) {
  if (typeof scope === 'function' && memberId) armedLoads.get(scope)?.delete(memberId);
}
/** 저장한 적이 있나 — [수정]을 열며 불러온 HR 값이 «서버에 쓰인 뒤» 지워졌으면 없다(만료와 다름 · pivit-work PW-2924) */
export const hasHrProfileEntry = (scope, memberId) => Boolean(memberId && scopeOf(scope)?.profile?.has(memberId));
/**
 * 페이지 [취소] 때 부른다 — [수정]을 열며 불러온 값을 «지금 불러온 값»으로 다시 친다(pivit-work PW-2924 11-21 되돌림).
 * [수정]을 1분 넘게 켜 두면 그 값이 위 1분을 넘겨, [취소] 뒤 읽기 화면이 다시 불러오는 몇 초 동안 본문이 비었다.
 * [취소]는 «바꾼 값을 버리고 읽기»라 [수정] 전 값이 곧 보일 값이고, 뒤에서 다시 불러온 값으로 바뀐다.
 */
export function keepLoadForCancel(scope, memberId) {
  const c = memberId ? scopeOf(scope) : null;
  if (!c) return;
  armLoad(scope, memberId);
  const now = Date.now();
  for (const kind of Object.keys(c)) {
    const hit = c[kind].get(memberId);
    if (hit) c[kind].set(memberId, { at: now, value: hit.value });
  }
}
/**
 * 보내기 시작하면 «만료»로 둔다 — 저장 뒤 새로 붙은 화면이 저장 전 값을 잠깐이라도 보이지 않게.
 * 지우지 않는 것은 저장이 막히거나(사유 창 [취소] · 날짜 조건 · 거절) 페이지 [취소]로 끝날 때
 * keepLoadForCancel 이 [수정] 전 값을 되살리게 하려는 것이다(적대적 리뷰 5회차 Major).
 */
export function forgetLoad(scope, memberId, { hard = false } = {}) {
  const c = memberId ? scopeOf(scope) : null;
  if (!c) return;
  for (const kind of Object.keys(c)) {
    const hit = c[kind].get(memberId);
    // hard: 서버에 무엇이든 쓰였을 수 있다(저장 성공 · 몫마다 따로 나가는 저장) — [취소]가 저장 전 값을 되살리지 않게 지운다
    if (hard) c[kind].delete(memberId);
    else if (hit) c[kind].set(memberId, { at: -Infinity, value: hit.value });
  }
}

// ── 미뤄 보내기 버퍼 (pivit-work PW-2797 · 구성원 상세 [수정] → 페이지 [저장]) ──────────────
// 여러 줄 목록(학력·경력·자격증·부양가족·교육·서류·보상 이력)의 «아직 안 보낸» 바뀜.
// 모양 `{ adds: [{ id: 'pending-N', body }], updates: { [id]: body }, deletes: [id] }`.
// 보이는 목록 = 불러온 줄 + 고친 줄 − 지운 줄 + 더한 줄. 안 보낸 줄은 `__pending: true` 로 표시한다.
const PENDING_PREFIX = 'pending-';
let pendingSeq = 0;
function emptyPending() {
  return { adds: [], updates: {}, deletes: [] };
}
function pendingOf(p) {
  return {
    adds: Array.isArray(p?.adds) ? p.adds : [],
    updates: p?.updates && typeof p.updates === 'object' ? p.updates : {},
    deletes: Array.isArray(p?.deletes) ? p.deletes : [],
  };
}
function isPendingId(id) {
  return typeof id === 'string' && id.startsWith(PENDING_PREFIX);
}
function pendingSize(p) {
  const q = pendingOf(p);
  return q.adds.length + Object.keys(q.updates).length + q.deletes.length;
}
function mergePending(rows, p) {
  const q = pendingOf(p);
  const gone = new Set(q.deletes);
  return (rows ?? [])
    .filter((r) => !gone.has(r.id))
    .map((r) => (q.updates[r.id] ? { ...r, ...q.updates[r.id] } : r))
    .concat(q.adds.map((a) => ({ ...a.body, id: a.id, __pending: true })));
}
/*
  «보낸 것» (pivit-work PW-2924 7회차). 저장 중 하나 보낼 때마다 버퍼에서 빼면, 서버에서 새 목록을 받기 전까지
  넣은 줄은 사라지고 지운 줄은 되살아났다(저장 중 0.35~8초 · 11-22 dev 확인 67). 보낸 것은 새 목록을 받을 때까지 따로 들고 그린다.
  하나 = `{ seq, op: 'add'|'update'|'delete', id, body, saved }` — `seq` 는 보낸 차례. 다시 불러오기는 «시작할 때까지 보낸 것»만 버린다
  (실패 뒤 다시 보낸 줄을 그 전에 시작한 늦은 응답이 지우지 않게). 더한 줄은 서버가 돌려준 줄(id)로 그려 [고치기]·[지우기]가 그대로 된다.
*/
function sentOps(before, after, seq, added) {
  const b = pendingOf(before);
  const a = pendingOf(after);
  const leftAdds = new Set(a.adds.map((x) => x.id));
  const leftDeletes = new Set(a.deletes);
  return [
    ...Object.entries(b.updates).filter(([id]) => !(id in a.updates)).map(([id, body]) => ({ seq, op: 'update', id, body })),
    ...b.adds.filter((x) => !leftAdds.has(x.id)).map((x) => ({ seq, op: 'add', id: x.id, body: x.body, saved: added && added.id === x.id ? added.saved : undefined })),
    ...b.deletes.filter((id) => !leftDeletes.has(id)).map((id) => ({ seq, op: 'delete', id })),
  ];
}
function withSent(rows, ops) {
  if (!ops || ops.length === 0) return rows ?? [];
  const gone = new Set(ops.filter((o) => o.op === 'delete').map((o) => o.id));
  const upd = {};
  for (const o of ops) if (o.op === 'update') upd[o.id] = { ...(upd[o.id] || {}), ...o.body };
  const have = new Set((rows ?? []).map((r) => r.id));
  const adds = ops.filter((o) => o.op === 'add').map((o) => {
    const saved = savedRowOf(o, have);
    if (saved === SAVED_SHOWN) return null;
    return saved ? { ...o.body, ...saved, id: saved.id } : { ...o.body, id: o.id, __pending: true };
  }).filter((r) => r && !have.has(r.id));
  return (rows ?? []).concat(adds)
    .filter((r) => !gone.has(r.id))
    .map((r) => (upd[r.id] ? { ...r, ...upd[r.id] } : r));
}
/*
  더한 줄의 서버 줄. 기록 저장은 그 줄 하나를, 교육 과정 추가는 그 사람의 교육 과정 목록 전체를 돌려준다 —
  목록이면 보낸 칸이 모두 같은 줄 중 아직 화면에 없는 것을 고른다. 같은 줄이 이미 화면에 있으면 SAVED_SHOWN(두 번 그리지 않음).
*/
const SAVED_SHOWN = Symbol('saved-shown');
function savedRowOf(o, have) {
  const saved = o.saved;
  if (Array.isArray(saved)) {
    const same = (r) => r && typeof r === 'object' && Object.entries(o.body ?? {}).every(([k, v]) => String(r[k] ?? '') === String(v ?? ''));
    const hits = saved.filter(same);
    const fresh = hits.find((r) => r.id && !have.has(r.id));
    if (fresh) return fresh;
    return hits.length > 0 ? SAVED_SHOWN : null;
  }
  return saved && typeof saved === 'object' && saved.id ? saved : null;
}
function dropSent(ops, upTo) {
  return (ops ?? []).filter((o) => o.seq > upTo);
}
/** 더하기(`id` 없음)·안 보낸 줄 고치기·있던 줄 고치기를 버퍼에 담는다. */
function pendingSave(p, id, body) {
  const q = pendingOf(p);
  if (!id) {
    pendingSeq += 1;
    return { ...q, adds: [...q.adds, { id: `${PENDING_PREFIX}${pendingSeq}`, body }] };
  }
  if (isPendingId(id)) return { ...q, adds: q.adds.map((a) => (a.id === id ? { ...a, body } : a)) };
  return { ...q, updates: { ...q.updates, [id]: body } };
}
/** 안 보낸 줄은 버퍼에서 빼고, 있던 줄은 지울 줄로 담는다(그 줄을 고친 것은 버린다). */
function pendingDelete(p, id) {
  const q = pendingOf(p);
  if (isPendingId(id)) return { ...q, adds: q.adds.filter((a) => a.id !== id) };
  const updates = Object.fromEntries(Object.entries(q.updates).filter(([k]) => k !== id));
  return { ...q, updates, deletes: q.deletes.includes(id) ? q.deletes : [...q.deletes, id] };
}
/**
 * 버퍼를 고치기 → 더하기 → 지우기 순서로 보낸다. 하나 보낼 때마다 남은 버퍼를 `onProgress` 로 알리고,
 * 처음 실패에서 멈춰 던진다(오류의 `remaining` 에 남은 버퍼) — 다시 누르면 안 보낸 것만 다시 간다.
 */
async function flushPending(p, { add, update, remove }, onProgress) {
  const q = pendingOf(p);
  let left = { adds: [...q.adds], updates: { ...q.updates }, deletes: [...q.deletes] };
  const step = (next, added) => { left = next; onProgress?.(left, added); };
  try {
    for (const [id, body] of Object.entries(q.updates)) {
      await update(id, body);
      step({ ...left, updates: Object.fromEntries(Object.entries(left.updates).filter(([k]) => k !== id)) });
    }
    for (const a of q.adds) {
      const saved = await add(a.body);
      step({ ...left, adds: left.adds.filter((x) => x.id !== a.id) }, { id: a.id, saved });
    }
    for (const id of q.deletes) {
      await remove(id);
      step({ ...left, deletes: left.deletes.filter((x) => x !== id) });
    }
  } catch (err) {
    if (err && typeof err === 'object') err.remaining = left;
    throw err;
  }
  return left;
}

/**
 * 보상 이력 창을 `pending`·`onPendingChange` 로 열었을 때 모은 바뀜을 보낸다 (pivit-work PW-2797).
 * 고치기 → 더하기 → 지우기 순서, 처음 실패에서 던진다(오류의 `remaining` 에 남은 버퍼).
 * `onProgress(left)` 를 주면 하나 보낼 때마다 남은 버퍼를 알린다 — 부모가 그것으로 `pending` 을 바꿔 두면
 * 다시 보낼 때 안 보낸 것만 간다.
 */
export async function flushSalaryPending(memberId, pending, { onAdd, onUpdate, onDelete, onProgress } = {}) {
  return flushPending(
    pending,
    {
      add: (body) => onAdd(memberId, body),
      update: (id, body) => onUpdate(memberId, id, body),
      remove: (id) => onDelete(memberId, id),
    },
    // 바깥에 알리는 모양은 그대로 «남은 버퍼» 하나(add 응답은 상세 페이지 안에서만 쓴다 · pivit-work PW-2924 7회차)
    onProgress ? (left) => onProgress(left) : undefined,
  );
}


/**
 * 학력·경력·자격증·부양가족 목록의 칸·표시 규칙 — HR 기록 창과 구성원 상세(PW-2797)가 같은 정의를 쓴다.
 */
function hrRecordDefs(L, todayIso) {
  const relLabel = (r) => (L.hrRelation && L.hrRelation[r]) || r;
  return {
    dependents: {
      kind: 'dependents',
      testId: 'hr-dependents',
      title: L.hrDependents || '부양가족',
      fields: [
        { key: 'name', label: L.hrDepName || '성명', required: true, maxLength: 80 }, // 기획서 arch-core-data-model §2-B-4 «최대 80자»(서버도 80 · PW-3266)
        { key: 'relation', label: L.hrDepRelation || '관계', required: true, options: optionsOf(L.hrRelation) },
        { key: 'dateOfBirth', label: L.hrDepBirth || '생년월일', kind: 'date', startView: 'year', max: todayIso, today: todayIso },
        // 처음부터 «부양중» — 서버도 값이 없으면 부양중으로 저장하고, 내 설정 부양가족 추가도 부양중으로 연다.
        // 비우는 «—»를 두면 화면은 «비부양», 저장은 «부양중»으로 갈렸다(pivit-work PW-2941).
        { key: 'isDependent', label: L.hrDepIsDependent || '부양 여부', kind: 'boolean', defaultValue: 'true', options: [{ value: 'true', label: L.hrDep || '부양중' }, { value: 'false', label: L.hrNotDep || '비부양' }] },
      ],
      render: (d) => `${d.name} · ${relLabel(d.relation)}${d.dateOfBirth ? ` · ${d.dateOfBirth}` : ''} · ${d.isDependent === false ? (L.hrNotDep || '비부양') : (L.hrDep || '부양중')}`,
      nameOf: (d) => d.name,
      emptyText: L.hrDependentsEmpty || '등록된 부양가족이 없습니다.',
      addLabel: L.hrDepAdd || '부양가족 추가',
    },
    education: {
      kind: 'education',
      testId: 'hr-education',
      title: L.hrEducation || '학력',
      fields: [
        // 글자 수는 서버 DTO 와 같다 — 넘치면 [저장하기] 때 영어 칸 키로 거절됐다(pivit-work PW-2942)
        { key: 'school', label: L.hrEduSchool || '학교명', required: true, maxLength: 120 },
        // 고졸이 아니면 전공이 필요하다 — 서버도 같은 규칙으로 거절한다(PW-1302). 학교명만 있는 줄을 고칠 때
        // 표시가 없으면 이유 모를 «저장하지 못했습니다»만 남았다(pivit-work PW-2714).
        // 서버 규칙에서 온 필수라 고치기로 연 옛 줄에서 규칙 칸을 안 건드리면 막지 않는다 — 서버(updateEducation)도
        // 그때는 규칙을 보지 않는다. 전공이 빈 옛 학사 줄의 최종학력만 바꾸는 저장이 막혔다(pivit-work PW-2942).
        { key: 'major', label: L.hrEduMajor || '전공', required: (form) => form.degree !== 'high_school', ruleRequired: true, maxLength: 120 },
        { key: 'degree', label: L.hrEduDegree || '학위', required: true, options: optionsOf(L.hrDegreeOptions) },
        { key: 'from', label: L.hrEduFrom || '입학', required: true, placeholder: 'YYYY-MM' },
        // 재학이면 잠그고 비운다 — 서버는 재학에 졸업일이 있으면 거절한다(pivit-work PW-2942)
        {
          key: 'to', label: L.hrEduTo || '졸업(예정)', placeholder: 'YYYY-MM',
          required: (form) => Boolean(form.status) && form.status !== 'enrolled',
          // 서버 규칙에서 온 필수 — 고치기로 연 옛 줄에서 규칙 칸을 안 건드리면 비어 있어도 막지 않는다(ruleKeys)
          ruleRequired: true,
          disabled: (form) => form.status === 'enrolled',
          disabledPlaceholder: L.hrEduEnrolledNoEnd || '재학 중(종료 없음)',
        },
        { key: 'status', label: L.hrEduStatus || '상태', required: true, options: optionsOf(L.hrEduStatusOptions) },
        { key: 'isFinal', label: L.hrEduFinal || '최종학력', kind: 'boolean', options: [{ value: 'true', label: L.hrYes || '예' }, { value: 'false', label: L.hrNo || '아니오' }] },
      ],
      render: (e) => [e.school, e.major, codeLabel(L.hrDegreeOptions, e.degree), (e.from || e.to) ? spanText(e.from, e.to, { korean: '~' }) : null, codeLabel(L.hrEduStatusOptions, e.status), e.isFinal ? (L.hrEduFinal || '최종학력') : null].filter(Boolean).join(' · '),
      nameOf: (e) => e.school,
      emptyText: L.hrEducationEmpty || '등록된 학력이 없습니다.',
      addLabel: L.hrEduAdd || '학력 추가',
      periodError: L.hrEduEndBeforeStart || '졸업이 입학보다 빠릅니다. 날짜를 고쳐야 저장할 수 있습니다.',
      // 서버 학력 규칙을 [학력 추가] 전에 — [저장하기] 때서야 어느 줄인지 모를 거절이 나오지 않게(pivit-work PW-2942)
      ruleError: (form) => educationRuleError(form, todayIso, L),
      formatError: (form) => educationFormatError(form, L),
      ruleKeys: EDUCATION_RULE_KEYS,
      ruleValueOf: educationSentValue,
      normalize: normalizeEducationForm,
    },
    career: {
      kind: 'career',
      testId: 'hr-career',
      title: L.hrCareer || '경력',
      fields: [
        { key: 'company', label: L.hrCareerCompany || '회사명', required: true, maxLength: 120 },
        { key: 'department', label: L.hrCareerDept || '부서', maxLength: 100 },
        { key: 'role', label: L.hrCareerRole || '직함', maxLength: 100 },
        { key: 'from', label: L.hrCareerFrom || '입사', required: true, placeholder: 'YYYY-MM' },
        { key: 'to', label: L.hrCareerTo || '퇴사', placeholder: 'YYYY-MM' },
      ],
      render: (c) => [c.company, c.department, c.role, spanText(c.from, c.to, { korean: '~' })].filter(Boolean).join(' · '),
      nameOf: (c) => c.company,
      emptyText: L.hrCareerEmpty || '등록된 경력이 없습니다.',
      addLabel: L.hrCareerAdd || '경력 추가',
      periodError: L.hrCareerEndBeforeStart || '퇴사가 입사보다 빠릅니다. 날짜를 고쳐야 저장할 수 있습니다.',
    },
    certifications: {
      kind: 'certifications',
      testId: 'hr-certifications',
      title: L.hrCert || '자격증',
      fields: [
        { key: 'name', label: L.hrCertName || '자격증명', required: true, maxLength: 120 },
        { key: 'issuer', label: L.hrCertIssuer || '발급기관', maxLength: 120 },
        { key: 'credentialNo', label: L.hrCertNo || '자격번호', maxLength: 80 },
        { key: 'issuedDate', label: L.hrCertIssued || '발급일', kind: 'date' },
        { key: 'expiryDate', label: L.hrCertExpiry || '만료일', kind: 'date' },
      ],
      render: (c) => [c.name, c.issuer, c.issuedDate && `${L.hrCertIssuedPrefix || '발급'} ${c.issuedDate}`, c.expiryDate && `${L.hrCertExpiryPrefix || '만료'} ${c.expiryDate}`].filter(Boolean).join(' · '),
      nameOf: (c) => c.name,
      emptyText: L.hrCertEmpty || '등록된 자격증이 없습니다.',
      addLabel: L.hrCertAdd || '자격증 추가',
      // 만료일이 발급일보다 앞이면 «만료일» 칸 아래 안내 + 저장을 막는다 — 경력과 같은 자리(pivit-work PW-3365)
      periodError: L.hrCertExpiryBeforeIssued || '만료일이 발급일보다 빠릅니다. 날짜를 고쳐야 저장할 수 있습니다.',
      periodKeys: ['issuedDate', 'expiryDate'],
      periodReversedOf: certExpiresBeforeIssued,
    },
  };
}

export function HrProfileModal({
  row, labels, onLoad, onSaveIdentity, onClose,
  // 「오늘」 `YYYY-MM-DD` — 보는 사람의 내 설정 타임존(PW-781). 안 주면 브라우저 시간대의 오늘.
  today,
  // 수료한 교육 과정·복리후생 (PW-920 재작업) — 넘기면 그 묶음을 넣고 고치고 지우는 자리가 선다.
  onLoadTrainings, onAddTraining, onUpdateTraining, onDeleteTraining,
  onLoadBenefits, onSaveBenefits,
  // 줄을 지우기 전에 묻는 자리 (PW-942) — `({ kind, label }) => Promise<boolean>`.
  confirmDelete,
  // 주민등록번호 [보기] (W62) — `(memberId) => Promise<{ nationalId: string | null }>`. 없으면 버튼이 없다.
  onRevealNationalId,
  // 회사가 주민등록번호 받기를 켰나 (PW-1923 · admin-spec §3.9-F-3). false 면 주민등록번호 줄 자체를 그리지 않는다.
  nationalIdEnabled = true,
  // 계좌번호 [보기] (PW-1622 · §3.2.3) — `(memberId) => Promise<{ bankAccount: string | null }>`.
  // 없으면 [보기]가 없고, 계좌가 있는 사람은 끝 네 자리만 보인다(새 번호는 넣을 수 없다).
  onRevealBankAccount,
  // 학력·경력·자격증·부양가족을 HR 이 넣고 고치고 지운다 (W63 · arch-core §2-B 「HR 입력 주도」).
  // `onSaveRecord(memberId, kind, recordId | null, body)` · `onDeleteRecord(memberId, kind, recordId)`,
  // kind 는 'education'·'career'·'certifications'·'dependents'. 없으면 목록만 보인다(종전).
  onSaveRecord, onDeleteRecord,
  // 인사서류 — `onUploadDocument(memberId, { docType, file })` · `onDownloadDocument(memberId, doc)`.
  // 지우기는 onDeleteRecord(memberId, 'documents', id).
  // `checkDocumentFile(file) => string | null` — 고르는 순간 앱이 파일을 본다(크기 한도 등). 글을 돌려주면 그 파일은
  // 잡지 않고 칸 아래 그 글을 띄운다(pivit-work PW-3323). 없으면 고른 파일을 그대로 잡는다(종전).
  onUploadDocument, onDownloadDocument, checkDocumentFile,
  // 퇴사가 확정돼 법정 보존분을 따로 보관한 사람인가 (PW-1429). 참이면 옮긴 칸(인적 사항·계약·급여·계좌·학력)
  // 자리에 입력창 대신 «따로 보관 중» 한 줄을 둔다. 값은 이미 원래 자리에 없다.
  archived = false,
  // 옮긴 기록을 3년이 지나 파기했나 — `labels.hrArchivedNote` 도 파기 문구로 온다 (pivit-work PW-4139)
  archivedPurged = false,
  // 저장 값 → 화면 글자 표(`{ nationality: { 대한민국: 'South Korea' } }` · 구성원 목록의 `valueLabels` 와 같은 꼴).
  // 읽기 줄의 보이는 글자에만 쓴다 — 입력칸 값은 저장 값 그대로(pivit-work PW-3926). 안 주면 저장 값 그대로.
  valueLabels,
}) {
  const L = labels || {};
  const todayIso = today || todayIsoInZone();
  const archivedText = L.hrArchivedNote || '퇴사가 확정되어 따로 보관 중입니다';
  /* 연락처 둘(휴대폰 · 개인 이메일)은 보관하는 동안 값이 보이고, 파기한 뒤에만 한 줄로 바뀐다 (pivit-work PW-4139) */
  const contact = (k, node) => (archived && archivedPurged ? <HrArchivedPair key={k} k={k} text={archivedText} /> : node);
  const [data, setData] = useState(null);
  const restricted = restrictedFieldsOf(data);
  const restrictedText = L.hrRestricted || '열람 권한 없음';
  /* 옮긴 칸이면 한 줄, 열람이 막힌 칸(`key`)이면 «열람 권한 없음» 한 줄, 아니면 원래 칸 */
  const kept = (k, node, key) => (archived ? <HrArchivedPair k={k} text={archivedText} />
    : key && restricted.has(key) ? <HrArchivedPair k={k} text={restrictedText} testId="hr-restricted-note" restricted /> : node);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // 신원 정보 편집 draft — onSaveIdentity 가 없으면 읽기 전용(기존 동작).
  const [identityDraft, setIdentityDraft] = useState(null);
  const [identityState, setIdentityState] = useState('idle');
  const [identityFailText, setIdentityFailText] = useState('');
  // 계좌번호 [보기]로 받은 전체 번호 — 이 창이 열려 있는 동안만 들고 있다(PW-1622).
  const [bankRevealed, setBankRevealed] = useState(null);
  const [bankRevealState, setBankRevealState] = useState('idle');

  useEffect(() => {
    // loading/error 초기값(true/false) — 모달은 열 때마다 새로 마운트되므로
    // effect 내 동기 setState 는 하지 않는다(react-hooks/set-state-in-effect 회피).
    let alive = true;
    Promise.resolve(onLoad(row?.id))
      .then((d) => { if (alive) setData(d); })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [row?.id, onLoad]);

  const identity = data?.identity ?? {};
  // 서버 값이 들어오면 draft 를 한 번 시드한다(렌더 중 파생 — effect 불필요).
  const [seededId, setSeededId] = useState(null);
  if (data && seededId !== row?.id) {
    setSeededId(row?.id ?? null);
    setIdentityDraft(flattenIdentity(identity));
    setIdentityState('idle');
  }
  const idDraft = identityDraft ?? flattenIdentity(identity);
  const setIdField = (key) => (v) => {
    setIdentityDraft((p) => ({ ...(p ?? identity), [key]: v }));
    setIdentityState('idle');
  };
  /* 포괄 계약 시간은 월 시간(0 이상 정수)만 받는다 — 기획 시안처럼 숫자 아닌 글자는 칸에서
     바로 걸러 낸다(PW-1058). 「10시간」을 치면 「10」이 남는다. */
  const setIdDigits = (key) => (v) => setIdField(key)(String(v ?? '').replace(/[^0-9]/g, ''));
  /* 마지막 출근일은 퇴사일보다 늦을 수 없다 (§3.2.1 ④ · PW-943 후속 · David 확정) — 같은 날은 된다.
     퇴사일은 이 창이 아니라 구성원 창에서 고친다. 그래서 그 창이 넘긴 행의 값과 견준다. */
  const lastDayAfterResign = lastWorkingDateAfterTermination(idDraft.lastWorkingDate, row);
  const lastDayBeforeHire = lastWorkingDateBeforeHire(
    { lastWorkingDate: idDraft.lastWorkingDate, hireDate: row?.hireDate },
    { lastWorkingDate: identity.lastWorkingDate, hireDate: row?.hireDate },
    row,
  );
  const rehireDateBad = rehireFirstHireNotBefore(idDraft.isRehire, idDraft.firstHireDate, row?.hireDate);
  // 서버(`moneyDigits`)와 같은 판정 — 공백·₩·끝 «원»은 걷고 정수·세 자리 쉼표만 받는다.
  const targetBonusText = String(idDraft.targetBonus ?? '').replace(/[\s₩]|원$/g, '');
  const targetBonusBad = targetBonusText !== '' && !isMoneyCellText(targetBonusText);
  const mealAllowanceBad = mealAllowanceInvalid(idDraft.mealAllowance);
  /* [보기]로 받은 번호가 입력칸에 채워진 것은 «고친 것»이 아니다 — 그 번호를 기준으로 견준다. */
  const identityBase = { ...flattenIdentity(identity), bankAccount: bankRevealed ?? '' };
  const identityDirty =
    !!identityDraft &&
    HR_IDENTITY_FIELDS.some(
      (k) => (identityDraft[k] ?? '') !== (identityBase[k] ?? ''),
    );
  const submitIdentity = () => {
    if (lastDayAfterResign || lastDayBeforeHire || rehireDateBad || targetBonusBad || mealAllowanceBad) return;
    setIdentityState('saving');
    /* [보기]로 연 번호를 그대로 두었으면 보내지 않는다 — 계좌는 손대지 않은 것이다. */
    const unrevealed =
      bankRevealed != null && idDraft.bankAccount === bankRevealed
        ? { ...idDraft, bankAccount: '' }
        : idDraft;
    /* 열람이 막힌 칸은 보내지 않는다 — 빈 값이 «지운다»로 읽혀 서버가 저장 전체를 거부한다(PW-3556) */
    const draftToSave = Object.fromEntries(Object.entries(unrevealed).filter(([key]) => !restricted.has(key)));
    Promise.resolve(onSaveIdentity(row?.id, shapeIdentityForSave(draftToSave)))
      .then((saved) => {
        // 서버가 돌려준 값이 정본 — 정규화(빈 문자열→null)를 화면에 반영한다.
        if (saved) {
          setData((d) => ({ ...(d ?? {}), identity: saved }));
          setIdentityDraft(flattenIdentity(saved));
          setBankRevealed(null);
        }
        setIdentityState('saved');
      })
      .catch((e) => { const text = appFailureText(e, L.hrIdentitySaveError || '저장에 실패했습니다.'); setIdentityFailText(text); setIdentityState(text ? 'error' : 'idle'); });
  };

  const revealBankAccount = () => {
    setBankRevealState('loading');
    Promise.resolve(onRevealBankAccount(row?.id))
      .then((r) => {
        const full = r?.bankAccount ?? '';
        setBankRevealed(full);
        setIdentityDraft((p) => ({ ...(p ?? flattenIdentity(identity)), bankAccount: full }));
        setBankRevealState('idle');
      })
      .catch(() => setBankRevealState('error'));
  };
  const hideBankAccount = () => {
    setBankRevealed(null);
    setIdentityDraft((p) => ({ ...(p ?? flattenIdentity(identity)), bankAccount: '' }));
  };

  const family = data?.family ?? {};
  const org = data?.org ?? {};
  const ec = family.emergencyContact ?? {};
  const deps = family.dependents ?? [];
  const recordDefs = hrRecordDefs(L, todayIso);
  // 저장·지우기 뒤에는 창 전체를 다시 읽는다 — 다섯 목록이 한 응답(hr-profile)에 실려 온다.
  const reload = () => Promise.resolve(onLoad(row?.id)).then((d) => { if (d) setData(d); });
  const recordHandlers = (kind) => ({
    onSave: onSaveRecord ? (recordId, body) => Promise.resolve(onSaveRecord(row?.id, kind, recordId, body)).then(reload) : undefined,
    onDelete: onDeleteRecord ? (recordId) => Promise.resolve(onDeleteRecord(row?.id, kind, recordId)).then(reload) : undefined,
    confirmDelete,
    labels: L,
  });

  return (
    // 껍데기는 공용 창 틀(ModalShell · PW-836). 읽기(+신원 저장) 창이라 아래 버튼 줄이 없다 —
    // 신원 저장 버튼은 그 칸 바로 아래에 산다.
    // [PW-2042] 한 사람의 기록이라 머리를 사람 프로필 창의 노란→흰 빛으로(PW-2036 동료 원본 창과 같은 처리).
    // 빛이 닫기 X 뒤까지 깔리게 머리를 본문 맨 위에 직접 그리고 틀의 제목 줄은 비운다.
    <ModalShell
      ariaLabel={`${row?.name || ''} · ${L.hrProfileTitle || 'HR 기록'}`}
      closeLabel={L.close || '닫기'}
      onClose={onClose}
      zIndex={1000}
      className="adm-shell adm-hr-shell"
      bodyClassName="adm-hr-frame"
      testId="hr-profile-modal"
      footer={null}
    >
      <div className="adm-hr-head" data-testid="hr-profile-head">
        <h2 id="hr-profile-title" className="tl-group-modal-title">{`${row?.name || ''} · ${L.hrProfileTitle || 'HR 기록'}`}</h2>
        <StatusBadge className="adm-meta-pill">{L.hrProfileDesc || '본인·HR 전용 · 읽기 전용(입력은 본인 내 설정)'}</StatusBadge>
      </div>
      <div className="adm-hr-body">
        {loading ? (
          <LoadingState>{L.loading || '불러오는 중…'}</LoadingState>
        ) : error ? (
          <div style={{ padding: 24, textAlign: 'center', color: T.muted, fontSize: 13 }}>{L.hrProfileError || 'HR 기록을 불러오지 못했습니다.'}</div>
        ) : (
          <>
            <HrSection title={L.hrIdentity || '개인 신원'}>
              {onSaveIdentity ? (
                <div data-testid="hr-identity-edit">
                  {contact(L.hrPersonalEmail || '개인 이메일', <HrEditPair k={L.hrPersonalEmail || '개인 이메일'} type="email" value={idDraft.personalEmail} onChange={setIdField('personalEmail')} />)}
                  {kept(L.hrBirthDate || '생년월일', (
                    <HrEditPair k={L.hrBirthDate || '생년월일'} date value={idDraft.birthDate} onChange={setIdField('birthDate')}
                    startView="year" max={todayIso} today={todayIso} />
                  ), 'birthDate')}
                  {kept(L.hrGender || '성별', (
                    <HrEditPair
                    k={L.hrGender || '성별'}
                    value={idDraft.gender}
                    onChange={setIdField('gender')}
                    options={L.hrGenderOptions || [{ value: 'male', label: '남성' }, { value: 'female', label: '여성' }, { value: 'other', label: '기타' }]}
                  />
                  ))}
                  {kept(L.hrNationality || '국적', (
                    <HrEditPair k={L.hrNationality || '국적'} value={idDraft.nationality} onChange={setIdField('nationality')} />
                  ))}
                  <HrEditPair k={L.hrLastName || '성'} value={idDraft.lastName} onChange={setIdField('lastName')} />
                  {/* 집 주소 다섯 칸 (PW-920 · 코어 §1-3-g 11~15번). 한 칸에 몰아 담으면
                      우편번호를 따로 쓰는 곳이 그 문자열을 다시 갈라내야 한다. */}
                  {archived ? (
                  <>
                  <HrArchivedPair k={L.hrAddress || '주소'} text={archivedText} />
                  </>
                  ) : (
                  <>
                  <HrEditPair k={L.hrAddressPostalCode || '우편번호'} value={idDraft.addressPostalCode} onChange={setIdField('addressPostalCode')} />
                  <HrEditPair k={L.hrAddressRegion || '시 · 도'} value={idDraft.addressRegion} onChange={setIdField('addressRegion')} />
                  <HrEditPair k={L.hrAddressDistrict || '시군구 · 동'} value={idDraft.addressDistrict} onChange={setIdField('addressDistrict')} />
                  <HrEditPair k={L.hrAddressDetail || '상세 주소'} value={idDraft.addressDetail} onChange={setIdField('addressDetail')} />
                  <HrEditPair k={L.hrAddressCountry || '국가'} value={idDraft.addressCountry} onChange={setIdField('addressCountry')} />
                  </>
                  )}
                  {kept(L.hrProbationEndDate || '수습 종료일', (
                    <HrEditPair k={L.hrProbationEndDate || '수습 종료일'} date value={idDraft.probationEndDate} onChange={setIdField('probationEndDate')} />
                  ))}
                  <HrEditPair k={L.hrLeaveStartDate || '휴직 시작일'} date value={idDraft.leaveStartDate} onChange={setIdField('leaveStartDate')} />
                  <HrEditPair k={L.hrLeaveEndDate || '휴직 종료일'} date value={idDraft.leaveEndDate} onChange={setIdField('leaveEndDate')} />
                  {archived ? (
                  <>
                  <HrArchivedPair k={L.hrMilitaryService || '병역'} text={archivedText} />
                  <HrArchivedPair k={L.hrHasDisability || '장애 여부'} text={archivedText} />
                  <HrArchivedPair k={L.hrIsVeteranFamily || '보훈 대상 여부'} text={archivedText} />
                  </>
                  ) : (
                  <>
                  <HrEditPair
                    k={L.hrMilitaryService || '병역'}
                    value={idDraft.militaryService}
                    onChange={setIdField('militaryService')}
                    options={L.hrMilitaryOptions || MILITARY_OPTIONS}
                  />
                  {/* ── 장애·보훈 (W62 · admin-spec §3.2.2) — 재입사 여부와 같은 예/아니오 칸 ── */}
                  <HrEditPair
                    k={L.hrHasDisability || '장애 여부'}
                    value={idDraft.hasDisability ? 'yes' : 'no'}
                    onChange={(v) => setIdField('hasDisability')(v === 'yes')}
                    options={L.hrYesNoOptions || [{ value: 'no', label: '아니오' }, { value: 'yes', label: '예' }]}
                  />
                  {/* 장애 여부가 꺼져 있으면 상세를 받지 않는다(§3.2.2 「플래그가 OFF면 입력란을 비활성」). */}
                  <HrEditPair
                    k={L.hrDisabilityInfo || '장애 정보'}
                    value={idDraft.hasDisability ? idDraft.disabilityInfo : ''}
                    onChange={setIdField('disabilityInfo')}
                    disabled={!idDraft.hasDisability}
                  />
                  <HrEditPair
                    k={L.hrIsVeteranFamily || '보훈 대상 여부'}
                    value={idDraft.isVeteranFamily ? 'yes' : 'no'}
                    onChange={(v) => setIdField('isVeteranFamily')(v === 'yes')}
                    options={L.hrYesNoOptions || [{ value: 'no', label: '아니오' }, { value: 'yes', label: '예' }]}
                  />
                  </>
                  )}
                  {/* 본인이 넣는 칸 — 여기서는 확인만 한다(§3.2.2 · §3.2.9). 영어 닉네임도 같다(§3.2.2 `nicknameEn`). */}
                  <HrPair k={L.hrNicknameEn || '영어 닉네임'} v={row?.nicknameEn} />
                  {kept(L.hrTshirtSize || '티셔츠 사이즈', <HrPair k={L.hrTshirtSize || '티셔츠 사이즈'} v={identity.tshirtSize} />)}
                  {nationalIdEnabled && kept(L.hrNationalId || '주민등록번호', (
                    <HrNationalIdRow
                    memberId={row?.id}
                    present={!!identity.nationalId?.present}
                    onReveal={onRevealNationalId}
                    labels={L}
                  />
                  ))}
                  {/* ── 고용 일자·근무 일정 (PW-920 · 코어 §1-3-g 분류 2·4) ── */}
                  {/* 기산일 칸은 구성원 창 «입사일» 바로 아래로 옮겼다 — 같은 값을 두 곳에서 고치지 않게(pivit-work PW-2418) */}
                  <HrEditPair k={L.hrFirstHireDate || '최초 입사일'} date value={idDraft.firstHireDate} onChange={setIdField('firstHireDate')} />
                  {kept(L.hrEmploymentTypeStartDate || '현 고용형태 시작일', (
                    <HrEditPair k={L.hrEmploymentTypeStartDate || '현 고용형태 시작일'} date value={idDraft.employmentTypeStartDate} onChange={setIdField('employmentTypeStartDate')} />
                  ))}
                  <HrEditPair k={L.hrLastWorkingDate || '마지막 출근일'} date value={idDraft.lastWorkingDate} onChange={setIdField('lastWorkingDate')} />
                  {!lastDayAfterResign && lastDayBeforeHire && (
                    <HrEditPairError><span data-testid="hr-last-working-date-error">{L.hrLastWorkingDateBeforeHire || '마지막 출근일은 입사일보다 앞설 수 없습니다'}</span></HrEditPairError>
                  )}
                  {lastDayAfterResign && (
                    <HrEditPairError><span data-testid="hr-last-working-date-error">{L.hrLastWorkingDateAfterResign || '마지막 출근일은 퇴사일보다 늦을 수 없습니다. 날짜를 고쳐야 저장할 수 있습니다.'}</span></HrEditPairError>
                  )}
                  <HrEditPair
                    k={L.hrIsRehire || '재입사 여부'}
                    value={idDraft.isRehire ? 'yes' : 'no'}
                    onChange={(v) => setIdField('isRehire')(v === 'yes')}
                    options={L.hrYesNoOptions || [{ value: 'no', label: '아니오' }, { value: 'yes', label: '예' }]}
                  />
                  {rehireDateBad && (
                    <span style={{ display: 'block', fontSize: 11, color: '#DC2626', paddingLeft: 96 }} role="alert" data-testid="hr-rehire-date-error">
                      {L.hrRehireDateOrder || '재입사자의 최초 입사일은 입사일보다 앞이어야 합니다. 날짜를 고쳐야 저장할 수 있습니다.'}
                    </span>
                  )}
                  {kept(L.hrWorkSchedule || '근무 일정', (
                    <HrEditPair
                    k={L.hrWorkSchedule || '근무 일정'}
                    value={idDraft.workSchedule}
                    onChange={setIdField('workSchedule')}
                    options={L.hrWorkScheduleOptions || []}
                  />
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 8 }}>
                    {identityState === 'error' && (
                      <span style={{ fontSize: 11, color: '#DC2626' }} role="alert">
                        {identityFailText}
                      </span>
                    )}
                    {identityState === 'saved' && (
                      <span style={{ fontSize: 11, color: '#16A34A' }} role="status">
                        {L.hrIdentitySaved || '저장됐습니다'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={submitIdentity}
                      disabled={!identityDirty || identityState === 'saving' || lastDayAfterResign || lastDayBeforeHire || rehireDateBad || targetBonusBad || mealAllowanceBad}
                      data-testid="hr-identity-save"
                      className="admin-emp-btn is-primary"
                    >
                      {identityState === 'saving' ? (L.hrIdentitySaving || '저장 중…') : (L.hrIdentitySave || '신원 정보 저장')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {contact(L.hrPersonalEmail || '개인 이메일', <HrPair k={L.hrPersonalEmail || '개인 이메일'} v={identity.personalEmail} />)}
                  {kept(L.hrBirthDate || '생년월일', (
                    <HrPair k={L.hrBirthDate || '생년월일'} v={identity.birthDate} />
                  ), 'birthDate')}
                  {kept(L.hrGender || '성별', (
                    <HrPair k={L.hrGender || '성별'} v={(L.hrGenderOptions || []).find((o) => o.value === identity.gender)?.label ?? identity.gender} />
                  ))}
                  {kept(L.hrNationality || '국적', (
                    <HrPair k={L.hrNationality || '국적'} v={axisValueLabel(valueLabels, 'nationality', identity.nationality)} />
                  ))}
                  {kept(L.hrAddress || '주소', (
                    <HrPair k={L.hrAddress || '주소'} v={joinAddressLine(identity.address)} />
                  ))}
                  {kept(L.hrProbationEndDate || '수습 종료일', (
                    <HrPair k={L.hrProbationEndDate || '수습 종료일'} v={identity.probationEndDate} />
                  ))}
                  <HrPair k={L.hrLeaveStartDate || '휴직 시작일'} v={identity.leaveStartDate} />
                  <HrPair k={L.hrLeaveEndDate || '휴직 종료일'} v={identity.leaveEndDate} />
                  {archived ? (
                  <>
                  <HrArchivedPair k={L.hrMilitaryService || '병역'} text={archivedText} />
                  <HrArchivedPair k={L.hrHasDisability || '장애 여부'} text={archivedText} />
                  <HrArchivedPair k={L.hrIsVeteranFamily || '보훈 대상 여부'} text={archivedText} />
                  </>
                  ) : (
                  <>
                  <HrPair
                    k={L.hrMilitaryService || '병역'}
                    v={militaryLabel(identity.militaryService, L.hrMilitaryOptions)}
                  />
                  <HrPair k={L.hrHasDisability || '장애 여부'} v={identity.hasDisability ? (L.hrYes || '예') : (L.hrNo || '아니오')} />
                  <HrPair k={L.hrDisabilityInfo || '장애 정보'} v={identity.hasDisability ? identity.disabilityInfo : null} />
                  <HrPair k={L.hrIsVeteranFamily || '보훈 대상 여부'} v={identity.isVeteranFamily ? (L.hrYes || '예') : (L.hrNo || '아니오')} />
                  </>
                  )}
                  <HrPair k={L.hrNicknameEn || '영어 닉네임'} v={row?.nicknameEn} />
                  {kept(L.hrTshirtSize || '티셔츠 사이즈', <HrPair k={L.hrTshirtSize || '티셔츠 사이즈'} v={identity.tshirtSize} />)}
                  {nationalIdEnabled && kept(L.hrNationalId || '주민등록번호', (
                    <HrNationalIdRow
                    memberId={row?.id}
                    present={!!identity.nationalId?.present}
                    onReveal={onRevealNationalId}
                    labels={L}
                  />
                  ))}
                </>
              )}
            </HrSection>
            {/*
              급여·계좌 (PW-920 · 코어 §1-3-g 분류 3).
              전부 가장 민감한 등급이라 **본인과 HR 만** 본다 — 이 모달은 어드민 전용
              경로로만 열린다. 계좌번호는 원래 값이 내려오지 않고, 손대지 않으면 보내지도
              않는다(빈 칸을 보내면 「지운다」가 된다).
            */}
            {onSaveIdentity && (
              <HrSection title={L.hrPaySection || '급여 · 계좌'}>
              {archived ? (
              <ArchivedNote text={archivedText} testId="hr-archived-note" />
              ) : (
              <>
                <HrEditPair
                  k={L.hrPayType || '급여 유형'}
                  value={idDraft.payType}
                  onChange={setIdField('payType')}
                  options={L.hrPayTypeOptions || []}
                />
                <HrEditPair
                  k={L.hrPayCycle || '급여 지급 주기'}
                  value={idDraft.payCycle}
                  onChange={setIdField('payCycle')}
                  options={L.hrPayCycleOptions || []}
                />
                <HrEditPair k={L.hrContractOvertime || '포괄 계약 시간 · 초과'} value={idDraft.contractOvertime} onChange={setIdDigits('contractOvertime')} inputMode="numeric" />
                <HrEditPair k={L.hrContractHoliday || '포괄 계약 시간 · 휴일'} value={idDraft.contractHoliday} onChange={setIdDigits('contractHoliday')} inputMode="numeric" />
                <HrEditPair k={L.hrContractNight || '포괄 계약 시간 · 야간'} value={idDraft.contractNight} onChange={setIdDigits('contractNight')} inputMode="numeric" />
                <div>
                  <HrEditPair k={L.hrMealAllowance || '실제 지급 식대(월)'} value={idDraft.mealAllowance} onChange={setIdField('mealAllowance')} inputMode="numeric" />
                  {mealAllowanceBad && (
                    <HrEditPairError>{L.hrPensionContributionInvalid || '금액은 소수점·단위 없는 정수로 적어 주세요.'}</HrEditPairError>
                  )}
                  <HrEditPairNote testId="hr-meal-allowance-hint">{L.hrMealAllowanceHint || MEAL_ALLOWANCE_HINT}</HrEditPairNote>
                </div>
                {/* 칸과 사유를 한 줄로 묶는다 — 묶지 않으면 섹션 줄 간격(12px)이 사유 위에도 붙는다 */}
                <div>
                  <HrEditPair k={L.hrTargetBonus || '타겟 보너스'} value={idDraft.targetBonus} onChange={setIdField('targetBonus')} />
                  {targetBonusBad && (
                    <HrEditPairError>{L.hrPensionContributionInvalid || '금액은 소수점·단위 없는 정수로 적어 주세요.'}</HrEditPairError>
                  )}
                </div>
                <HrEditPair k={L.hrTargetBonusStart || '타겟 보너스 시작'} date value={idDraft.targetBonusStart} onChange={setIdField('targetBonusStart')} />
                <HrEditPair k={L.hrTargetBonusEnd || '타겟 보너스 종료'} date value={idDraft.targetBonusEnd} onChange={setIdField('targetBonusEnd')} />
                <HrEditPair k={L.hrBankName || '은행명'} value={idDraft.bankName} onChange={setIdField('bankName')} />
                <HrBankAccountRow
                  name={row?.name}
                  bankAccount={identity.bankAccount}
                  revealed={bankRevealed != null}
                  state={bankRevealState}
                  value={idDraft.bankAccount}
                  onChange={setIdField('bankAccount')}
                  onReveal={onRevealBankAccount ? revealBankAccount : undefined}
                  onHide={hideBankAccount}
                  labels={L}
                />
              </>
              )}
              </HrSection>
            )}
            {onLoadTrainings && archived && <HrArchivedSection title={L.hrTrainings || '수료한 교육 과정'} text={archivedText} />}
            {onLoadTrainings && !archived && (
              <HrTrainingsSection
                memberId={row?.id}
                labels={L}
                onLoad={onLoadTrainings}
                onAdd={onAddTraining}
                onUpdate={onUpdateTraining}
                onDelete={onDeleteTraining}
                confirmDelete={confirmDelete}
              />
            )}
            {onLoadBenefits && archived && <HrArchivedSection title={L.hrBenefits || '복리후생'} text={archivedText} />}
            {onLoadBenefits && !archived && (
              <HrBenefitsSection memberId={row?.id} labels={L} onLoad={onLoadBenefits} onSave={onSaveBenefits} />
            )}
            <HrSection title={L.hrFamily || '가족'}>
              {kept(L.hrMarital || '혼인 여부', <HrPair k={L.hrMarital || '혼인 여부'} v={codeLabel(L.hrMaritalOptions, family.maritalStatus)} />)}
              {kept(L.hrEmergency || '비상연락처', <HrPair k={L.hrEmergency || '비상연락처'} v={[ec.name, ec.relation, ec.phone].filter(Boolean).join(' · ')} />)}
            </HrSection>
            {archived ? <HrArchivedSection title={L.hrDependents || '부양가족'} text={archivedText} /> : (
              <HrRecordListSection
                {...recordDefs.dependents}
                items={deps}
                {...recordHandlers('dependents')}
              />
            )}
            {archived || restricted.has('education') ? (
            <HrSection title={L.hrEducation || '학력'}>
            {kept(L.hrEducation || '학력', null, 'education')}
            </HrSection>
            ) : (
              <HrRecordListSection
                {...recordDefs.education}
                items={org.education ?? []}
              {...recordHandlers('education')}
            />
            )}
            {archived ? <HrArchivedSection title={L.hrCareer || '경력'} text={archivedText} /> : (
              <HrRecordListSection
                {...recordDefs.career}
                items={org.career ?? []}
                {...recordHandlers('career')}
              />
            )}
            {archived ? <HrArchivedSection title={L.hrCert || '자격증'} text={archivedText} /> : (
              <HrRecordListSection
                {...recordDefs.certifications}
                items={org.certifications ?? []}
                {...recordHandlers('certifications')}
              />
            )}
            {archived ? <HrArchivedSection title={L.hrDocuments || '증빙서류'} text={archivedText} /> : (
            <HrDocumentsSection
              title={L.hrDocuments || '증빙서류'}
              items={org.documents ?? []}
              docTypeOptions={optionsOf(L.hrDocTypeOptions)}
              emptyText={L.hrDocumentsEmpty || '첨부된 서류가 없습니다.'}
              labels={L}
              onUpload={onUploadDocument ? (arg) => Promise.resolve(onUploadDocument(row?.id, arg)).then(reload) : undefined}
              checkFile={checkDocumentFile}
              onDownload={onDownloadDocument ? (doc) => onDownloadDocument(row?.id, doc) : undefined}
              onDelete={recordHandlers('documents').onDelete}
              confirmDelete={confirmDelete}
            />
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
  }

// ── 구성원 상세 탭 안의 HR 기록 (pivit-work PW-2797) ──────────────────────────────
/**
 * 구성원 상세 페이지 탭이 이 창의 칸을 나눠 싣는다 — 창 틀·제목 없이 `part` 한 묶음만.
 * 페이지 화면이 이미 그리고 저장하는 칸(수습 종료일·휴직 기간·휴직 사유·기산일)은 여기서 그리지도 보내지도 않는다.
 */
const INLINE_PARTS = {
  person: [
    'lastName', 'personalEmail', 'birthDate', 'gender', 'nationality',
    'addressPostalCode', 'addressRegion', 'addressDistrict', 'addressDetail', 'addressCountry',
    'militaryService', 'hasDisability', 'disabilityInfo', 'isVeteranFamily',
  ],
  work: [
    'firstHireDate', 'isRehire', 'employmentTypeStartDate', 'lastWorkingDate', 'workSchedule',
    /* 1일 소정근로시간(pivit-work PW-3190) — 부르는 쪽이 `dailyWork` 문구를 줄 때만 칸이 선다 */
    'dailyWorkMinutes',
  ],
  /* 포괄 계약 시간은 §3.2.2 «보상 정보» 칸이라 보상 탭(§3.2-D «탭별 칸») */
  comp: ['payType', 'payCycle', 'contractOvertime', 'contractHoliday', 'contractNight', 'mealAllowance', 'targetBonus', 'targetBonusStart', 'targetBonusEnd', 'bankName', 'bankAccount'],
  records: [],
};
const ADDRESS_KEYS = ['addressPostalCode', 'addressRegion', 'addressDistrict', 'addressDetail', 'addressCountry'];
const CONTRACT_KEYS = ['contractOvertime', 'contractHoliday', 'contractNight'];
const RECORD_KINDS = ['dependents', 'education', 'career', 'certifications', 'documents'];
const optionText = (options, v) => (options || []).find((o) => o.value === v)?.label ?? v;

/**
 * 고친 칸만 담은 신원 패치. 주소·포괄 계약 시간은 묶음째, 장애 여부를 끄면 장애 정보도 비운다.
 * 손대지 않은 계좌번호·[보기]로 연 번호를 그대로 둔 것은 보내지 않는다. 바뀐 것이 없으면 null.
 */
function identityPatchOf(draft, base, keys, bankRevealed) {
  const changed = keys.filter((k) => (draft[k] ?? '') !== (base[k] ?? ''));
  if (changed.length === 0) return null;
  const toSave = bankRevealed != null && draft.bankAccount === bankRevealed ? { ...draft, bankAccount: '' } : draft;
  const full = shapeIdentityForSave(toSave);
  const patch = {};
  for (const k of changed) {
    if (ADDRESS_KEYS.includes(k)) patch.address = full.address;
    else if (CONTRACT_KEYS.includes(k)) patch.contractHours = full.contractHours;
    else if (k === 'bankAccount') { if (full.bankAccount !== undefined) patch.bankAccount = full.bankAccount; }
    else if (k === 'hasDisability') {
      patch.hasDisability = !!draft.hasDisability;
      if (!draft.hasDisability) patch.disabilityInfo = null;
    } else if (k === 'disabilityInfo') { if (draft.hasDisability) patch.disabilityInfo = full.disabilityInfo; }
    else patch[k] = full[k];
  }
  return Object.keys(patch).length ? patch : null;
}

/**
 * @param {object} props HrProfileModal 과 같은 손잡이(onClose 제외) +
 * @param {'person'|'work'|'comp'|'records'} props.part 그릴 묶음
 * @param {boolean} [props.editable] false = 읽기(값만 · 빈 값 «—»), true = 칸. 칸에서 바꾼 것은 바로 보내지 않는다.
 * @param {(fn: (() => Promise<void>) | null) => void} [props.registerFlush] 수정 모드로 붙을 때 «모은 바뀜 보내기»를 넘기고, 떨어질 때 null.
 *   보내기는 처음 실패에서 던지고 안 보낸 것은 남긴다 — 다시 부르면 남은 것만 보낸다.
 * @param {(dirty: boolean) => void} [props.onDirtyChange] 모은 바뀜이 생기거나 다 없어질 때.
 * @param {(memberId: string, records: Array<{kind: string, op: 'add'|'update'|'delete', name: string|null, before: string|null, after: string|null}>, send: () => Promise<void>) => Promise<void>} [props.onSaveSession]
 *   [저장] 한 번을 통째로 맡긴다 — 보내기 «전에» 이번 저장에 실릴 기록 줄 목록(표시 이름 · 앞 값 · 뒤 값)을 넘기고, `send` 로 보낸다.
 *   부르는 쪽이 사유 창을 저장 1회에 한 번만 띄우고 받은 사유를 모든 요청에 싣는다(pivit-work PW-2924 · 개인정보 변경 이력 정책서 §2-5).
 *   없으면 종전처럼 바로 보낸다.
 * @param {object} [props.dailyWork] «근무·고용» 1일 소정근로시간 칸 문구(pivit-work PW-3190) — `label` · `hours` · `minutes` · `hint` ·
 *   `emptyHint`(비었을 때 뒤에 붙는 말) · `changeNotice`(값을 바꾼 동안 · 없으면 안 보임) · `range`(범위 밖 오류) · `clear`. 없으면 칸을 두지 않는다.
 * @param {(invalid: boolean) => void} [props.onInvalidChange] 고쳐야 저장할 수 있는 칸이 생기거나 없어질 때 — 페이지가 [저장]을 잠근다.
 * 버리기는 부모가 key 를 바꿔 다시 붙인다.
 */
export function HrProfileInline({
  part, editable = false, canStartEdit, registerFlush, onDirtyChange,
  /* 서버에 한 건이라도 쓰일 때마다 — 상세 페이지가 [취소] 때 저장 전 값을 되살리지 않게(pivit-work PW-2924) */
  onWrote,
  row, labels, onLoad, onSaveIdentity, today,
  /* 저장된 입사일 — `row` 는 고치는 중인 값이라, 입사일을 이번에 바꿨는지 가른다(pivit-work PW-4517) */
  savedHireDate,
  /* 저장된 퇴사일 — 같은 까닭(admin-spec §3.2.1 ④) */
  savedTerminationDate,
  onLoadTrainings, onAddTraining, onUpdateTraining, onDeleteTraining,
  onLoadBenefits, onSaveBenefits, confirmDelete,
  onRevealNationalId, nationalIdEnabled = true, onRevealBankAccount,
  onSaveRecord, onDeleteRecord, onUploadDocument, onDownloadDocument, onSaveSession,
  /* 고른 인사서류를 앱이 먼저 본다(`HrProfileModal` 의 checkDocumentFile 과 같은 꼴 · pivit-work PW-3323) */
  checkDocumentFile,
  archived = false,
  // 옮긴 기록을 3년이 지나 파기했나 — `labels.hrArchivedNote` 도 파기 문구로 온다 (pivit-work PW-4139)
  archivedPurged = false,
  renderNames, namesTail, phone,
  dailyWork, onInvalidChange,
  /* 마지막 출근일은 그대로 두고 입사일 · 퇴사일만 바꿔 어긋났을 때 그 칸의 이름(아니면 null) — 두 칸은 상세 페이지가 그린다(pivit-work PW-4517) */
  onLastDayClash,
  /* 서버가 마지막 출근일 칸을 짚어 거절한 사유 · 그 칸을 다시 고치면 `onLastWorkingDateEdit`(pivit-work PW-4517) */
  lastWorkingDateError, onLastWorkingDateEdit,
  /* 저장 값 → 화면 글자 표(`HrProfileModal` 과 같은 꼴) — 읽기 줄의 보이는 글자에만(pivit-work PW-3926). 안 주면 저장 값 그대로 */
  valueLabels,
}) {
  const L = labels || {};
  const memberId = row?.id;
  const todayIso = today || todayIsoInZone();
  const archivedText = L.hrArchivedNote || '퇴사가 확정되어 따로 보관 중입니다';
  /* 연락처 둘(휴대폰 · 개인 이메일)은 보관하는 동안 값이 보이고, 파기한 뒤에만 한 줄로 바뀐다 (pivit-work PW-4139) */
  const contact = (k, node) => (archived && archivedPurged ? <HrArchivedPair key={k} k={k} text={archivedText} /> : node);
  const restrictedText = L.hrRestricted || '열람 권한 없음';
  const restrictedPair = (k, key) => <HrArchivedPair key={key} k={k} text={restrictedText} testId="hr-restricted-note" restricted />;
  /* 옮긴 칸이면 한 줄, 열람이 막힌 칸(`key` · 아래 `restricted`)이면 «열람 권한 없음» 한 줄, 아니면 원래 칸 */
  const kept = (k, node, key) => (archived ? <HrArchivedPair k={k} text={archivedText} />
    : key && restricted.has(key) ? <HrArchivedPair k={k} text={restrictedText} testId="hr-restricted-note" restricted /> : node);
  const yesNo = L.hrYesNoOptions || [{ value: 'no', label: '아니오' }, { value: 'yes', label: '예' }];
  const genderOptions = L.hrGenderOptions || [{ value: 'male', label: '남성' }, { value: 'female', label: '여성' }, { value: 'other', label: '기타' }];

  // 읽기로 붙을 때만 방금 불러온 값으로 먼저 그린다
  const [data, setData] = useState(() => (editable ? null : recentLoad(onLoad, 'profile', memberId)));
  const restricted = restrictedFieldsOf(data);
  const closed = closedFieldsOf(data);
  const [loading, setLoading] = useState(() => data === null);
  const [error, setError] = useState(false);
  const [identityDraft, setIdentityDraft] = useState(null);
  const [bankRevealed, setBankRevealed] = useState(null);
  const [bankRevealState, setBankRevealState] = useState('idle');
  const [recPending, setRecPending] = useState({});
  /* 보냈지만 새 목록을 아직 못 받은 것 — 받을 때까지 화면에 그대로 그린다(sentOps · pivit-work PW-2924 7회차).
     사람이 바뀌면 부르는 쪽이 이 부품을 새로 붙인다(key) */
  const [recSent, setRecSent] = useState({});
  const [trPending, setTrPending] = useState(emptyPending);
  const [trSent, setTrSent] = useState([]);
  const [trEpoch, setTrEpoch] = useState(0);
  const sendSeq = useRef(0);
  const reloadSeq = useRef(0);
  const reloadApplied = useRef(0);
  const trEpochRef = useRef(0);
  const trReloadUpTo = useRef({});
  const [benefits, setBenefits] = useState(null);
  const [benefitsSaved, setBenefitsSaved] = useState(null);
  /* 1일 소정근로시간 두 칸에 친 글자 — 손대기 전(null)에는 저장된 분에서 만든다(pivit-work PW-3190) */
  const [dwText, setDwText] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve(onLoad(memberId))
      .then((d) => { rememberLoad(onLoad, 'profile', memberId, d); if (alive) { setData(d); } })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [memberId, onLoad]);
  const reload = () => {
    const upTo = sendSeq.current;
    reloadSeq.current += 1;
    const tag = reloadSeq.current;
    return Promise.resolve(onLoad(memberId)).then((d) => {
      // 늦게 온 옛 응답은 버린다 — 뒤에 시작한 다시 불러오기가 이미 그렸다
      if (!d || tag < reloadApplied.current) return;
      reloadApplied.current = tag;
      rememberLoad(onLoad, 'profile', memberId, d);
      setData(d);
      setRecSent((prev) => Object.fromEntries(Object.entries(prev).map(([k, ops]) => [k, dropSent(ops, upTo)])));
    }).catch(() => {});
  };

  const identity = data?.identity ?? {};
  const flat = flattenIdentity(identity);
  /* `identityDraft` 에는 손댄 칸만 담는다 — 먼저 그린 값 위에서 친 뒤 새 응답이 와도 친 칸은 남고 나머지 칸만 새 값이 된다 (pivit-work PW-4385) */
  const idDraft = { ...flat, ...(identityDraft ?? {}) };
  const setIdField = (key) => (v) => setIdentityDraft((p) => ({ ...(p ?? {}), [key]: v }));
  const setIdDigits = (key) => (v) => setIdField(key)(String(v ?? '').replace(/[^0-9]/g, ''));

  const partKeys = INLINE_PARTS[part] || [];
  const identityBase = { ...flat, bankAccount: bankRevealed ?? '' };
  const identityPatch = editable && identityDraft ? identityPatchOf(idDraft, identityBase, partKeys, bankRevealed) : null;
  /* 퇴사한 사람의 퇴사일을 앞당기면 손대지 않은 마지막 출근일은 서버가 함께 당긴다 — «날짜를 고쳐야 저장할 수 있습니다»는 사실이 아니다 (pivit-work PW-2576 · PW-4209) */
  const lastDayUntouched = (idDraft.lastWorkingDate ?? '') === (flat.lastWorkingDate ?? '');
  const dayOf = (v) => String(v ?? '').slice(0, 10);
  const endChanged = savedTerminationDate !== undefined && dayOf(row?.terminationDate) !== dayOf(savedTerminationDate);
  /* 재직자도(퇴사 예약 중이어도) 저장된 두 날이 같으면 서버가 마지막 출근일을 새 퇴사일로 옮긴다(서버 `followingLastWorkingDate` · PW-4517) */
  const lastDayMovesToEnd = lastDayUntouched && endChanged && Boolean(dayOf(row?.terminationDate))
    && !(row?.employmentStatus === 'terminated' && row?.terminationDateError)
    && dayOf(flat.lastWorkingDate) === dayOf(savedTerminationDate);
  const lastDayFollows = lastDayMovesToEnd || (lastDayUntouched && row?.employmentStatus === 'terminated' && Boolean(row?.terminationDateError));
  const lastDayAfterResign = part === 'work' && !lastDayFollows
    && lastWorkingDateAfterTermination(idDraft.lastWorkingDate, row);
  const lastDayBeforeHire = part === 'work' && editable && !lastDayMovesToEnd && lastWorkingDateBeforeHire(
    { lastWorkingDate: idDraft.lastWorkingDate, hireDate: row?.hireDate },
    { lastWorkingDate: flat.lastWorkingDate, hireDate: savedHireDate === undefined ? row?.hireDate : savedHireDate },
    row,
  );
  const lastDayBeforeHireText = L.hrLastWorkingDateBeforeHire || '마지막 출근일은 입사일보다 앞설 수 없습니다';
  /* 두 칸은 한 화면에 안 들어올 만큼 떨어져 있다 — 입사일 · 퇴사일만 고친 사람에게는 고친 칸 아래에도 보인다 */
  const lastDayClash = !lastDayUntouched ? null : lastDayAfterResign && endChanged ? 'terminationDate' : lastDayBeforeHire ? 'hireDate' : null;
  const clashRef = useRef(onLastDayClash);
  useEffect(() => { clashRef.current = onLastDayClash; });
  useEffect(() => { clashRef.current?.(lastDayClash); }, [lastDayClash]);
  useEffect(() => () => clashRef.current?.(null), []);
  const lastDayEditRef = useRef(onLastWorkingDateEdit);
  useEffect(() => { lastDayEditRef.current = onLastWorkingDateEdit; });
  const seenLastDayRef = useRef(idDraft.lastWorkingDate);
  useEffect(() => {
    if (seenLastDayRef.current === idDraft.lastWorkingDate) return;
    seenLastDayRef.current = idDraft.lastWorkingDate;
    lastDayEditRef.current?.();
  }, [idDraft.lastWorkingDate]);
  const rehireDateBad = part === 'work' && rehireFirstHireNotBefore(idDraft.isRehire, idDraft.firstHireDate, row?.hireDate);
  const targetBonusText = String(idDraft.targetBonus ?? '').replace(/[\s₩]|원$/g, '');
  const targetBonusBad = part === 'comp' && editable && targetBonusText !== '' && !isMoneyCellText(targetBonusText);
  const mealAllowanceBad = part === 'comp' && editable && mealAllowanceInvalid(idDraft.mealAllowance);
  /* 1일 소정근로시간 — 못 읽는 값이면 신원 고침에 싣지 않고(마지막으로 읽힌 값 그대로) [저장]을 잠근다 */
  const dwShown = dwText ?? splitDailyWorkMinutes(idDraft.dailyWorkMinutes);
  const dwParsed = parseDailyWorkParts(dwShown.hours, dwShown.minutes);
  const dailyWorkBad = part === 'work' && editable && Boolean(dailyWork) && !dwParsed.ok;
  const dwChanged = dwText !== null && (!dwParsed.ok || dwParsed.minutes !== (typeof flat.dailyWorkMinutes === 'number' ? flat.dailyWorkMinutes : null));
  const setDailyWork = (next) => {
    setDwText(next);
    const p = parseDailyWorkParts(next.hours, next.minutes);
    if (p.ok) setIdField('dailyWorkMinutes')(p.minutes);
  };
  /* 부르는 쪽 손잡이는 렌더마다 새 함수라 ref 로 들고, 값이 바뀔 때만 알린다 — 떨어질 때 잠금을 푼다 */
  const invalidRef = useRef(onInvalidChange);
  useEffect(() => { invalidRef.current = onInvalidChange; });
  /* 마지막 출근일이 퇴사일보다 늦으면 [저장]도 잠근다(admin-spec §3.2.1 ④ · pivit-work PW-4209). 이미 거꾸로 저장된 사람의 다른 칸은 막지 않게 신원 칸이나 퇴사일을 고쳤을 때만 — 아래 `flush` 와 같은 조건 */
  const saveLocked = dailyWorkBad || lastDayBeforeHire || ((Boolean(identityPatch) || endChanged) && lastDayAfterResign);
  useEffect(() => { invalidRef.current?.(saveLocked); }, [saveLocked]);
  useEffect(() => () => invalidRef.current?.(false), []);

  const dirty = Boolean(identityPatch)
    || RECORD_KINDS.some((k) => pendingSize(recPending[k]) > 0)
    || pendingSize(trPending) > 0
    || Boolean(benefits);
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  /* 저장된 마지막 출근일이 이번에 고친 입사일 · 퇴사일과 어긋나는데 새 마지막 출근일은 맞다 — 몫마다 따로 나가는 저장(발령 · 소속 · 파일)에서는
     서버가 날짜마다 저장된 값과 견주므로 이 몫이 먼저 가야 한다(pivit-work PW-4517) */
  const sentFirst = useRef(null);
  const savedLastDay = dayOf(flat.lastWorkingDate);
  const lastDayGoesFirst = Boolean(identityPatch) && 'lastWorkingDate' in identityPatch && Boolean(savedLastDay) && (
    (dayOf(row?.hireDate) !== dayOf(savedHireDate) && savedLastDay < dayOf(row?.hireDate))
    || (endChanged && Boolean(dayOf(row?.terminationDate)) && savedLastDay > dayOf(row?.terminationDate)));
  const sendIdentityFirst = async () => {
    const saved = await onSaveIdentity(memberId, identityPatch);
    forgetLoad(onLoad, memberId, { hard: true });
    onWrote?.();
    sentFirst.current = { saved };
  };
  const undoIdentityFirst = async () => {
    if (!sentFirst.current) return;
    sentFirst.current = null;
    try {
      await onSaveIdentity(memberId, identityPatchOf(identityBase, idDraft, partKeys, bankRevealed));
    } catch {
      /* 친 값은 칸에 남아 있어 다시 저장할 수 있다 — 앞 실패의 이유를 덮지 않는다 */
    }
  };

  const flush = async () => {
    if (dailyWorkBad || lastDayBeforeHire || (endChanged && lastDayAfterResign) || (identityPatch && (lastDayAfterResign || rehireDateBad || targetBonusBad || mealAllowanceBad))) {
      throw new Error(L.hrInlineInvalid || '고쳐야 할 칸이 있어 저장하지 못했습니다.');
    }
    if (benefits?.invalid) throw new Error(L.hrPensionContributionInvalid || '금액은 소수점·단위 없는 정수로 적어 주세요.');
    const trainingsTouched = pendingSize(trPending) > 0;
    /* `send` 는 다시 불릴 수 있다 — 앱이 사유 창을 연 채 뒤 요청의 실패를 보이고 [변경 저장]으로 다시 보낼 때(pivit-work PW-2924).
       그래서 보낸 것을 이 저장 안에서 따로 세고(화면 상태는 다음 렌더에야 바뀐다) 남은 것만 보낸다. */
    const left = Object.fromEntries(RECORD_KINDS.map((k) => [k, recPending[k]]));
    let trLeft = trPending;
    let identityDone = !identityPatch;
    let benefitsDone = !benefits;
    /* 서버에 한 건이라도 쓰인 «뒤»에만 [수정] 전 값을 지운다 — 사유 창 [취소]·첫 요청 거절처럼 아무것도 안 쓰인 채 끝나면
       페이지 [취소]가 그 값으로 바로 그린다(pivit-work PW-2924 11-21 16:53 dev 되돌림 · 묶음 저장은 성공해야 첫 응답이 온다) */
    const wrote = () => { forgetLoad(onLoad, memberId, { hard: true }); onWrote?.(); };
    const send = async () => {
      forgetLoad(onLoad, memberId);
      try {
        if (!identityDone) {
          const saved = sentFirst.current ? sentFirst.current.saved : await onSaveIdentity(memberId, identityPatch);
          sentFirst.current = null;
          wrote();
          identityDone = true;
          setData((d) => ({ ...(d ?? {}), identity: saved || { ...(d?.identity ?? {}), ...identityPatch } }));
          setIdentityDraft(null);
          setBankRevealed(null);
        }
        for (const kind of RECORD_KINDS) {
          const p = left[kind];
          if (!pendingSize(p)) continue;
          const progress = (rest, added) => {
            wrote();
            sendSeq.current += 1;
            const sent = sentOps(left[kind], rest, sendSeq.current, added);
            setRecSent((prev) => ({ ...prev, [kind]: [...(prev[kind] ?? []), ...sent] }));
            left[kind] = rest;
            setRecPending((prev) => ({ ...prev, [kind]: rest }));
          };
          if (kind === 'documents') {
            await flushPending(p, {
              add: (body) => onUploadDocument(memberId, body),
              update: () => Promise.resolve(),
              remove: (id) => onDeleteRecord(memberId, 'documents', id),
            }, progress);
          } else {
            await flushPending(p, {
              add: (body) => onSaveRecord(memberId, kind, null, body),
              update: (id, body) => onSaveRecord(memberId, kind, id, body),
              remove: (id) => onDeleteRecord(memberId, kind, id),
            }, progress);
          }
        }
        if (pendingSize(trLeft) > 0) {
          await flushPending(trLeft, {
            add: (body) => onAddTraining(memberId, body),
            update: (id, body) => onUpdateTraining(memberId, id, body),
            remove: (id) => onDeleteTraining(memberId, id),
          }, (rest, added) => {
            wrote();
            sendSeq.current += 1;
            const sent = sentOps(trLeft, rest, sendSeq.current, added);
            setTrSent((prev) => [...prev, ...sent]);
            trLeft = rest;
            setTrPending(rest);
          });
        }
        if (!benefitsDone) {
          const savedBenefits = await onSaveBenefits(memberId, benefits.body);
          wrote();
          benefitsDone = true;
          setBenefits(null);
          /* 다시 붙이면(«불러오는 중…») 저장 중 칸이 비었다 — 저장한 값을 그 자리에 그대로 둔다(pivit-work PW-2924 7회차) */
          setBenefitsSaved({ value: savedBenefits ?? benefits.body });
        }
      } finally {
        /* 보낸 만큼은 서버 값으로 다시 그린다 — 실패해도 이미 간 줄이 화면에서 사라지지 않게 */
        if (RECORD_KINDS.some((k) => pendingSize(recPending[k]) > 0)) reload();
        if (trainingsTouched) {
          trEpochRef.current += 1;
          trReloadUpTo.current[trEpochRef.current] = sendSeq.current;
          setTrEpoch(trEpochRef.current);
        }
      }
    };
    return onSaveSession ? onSaveSession(memberId, pendingRecordLines(), send) : send();
  };
  /*
    이번 저장에 실릴 기록 줄 — 개인정보 변경 이력 정책서 §3-C-2 · §3-D-2 모양으로.
    `name` = 그 기록의 표시 이름(학교명 · 회사명 · 자격증명 · «이름(관계)» · 파일명) — 창 이름표가 «학력 · {name}».
    추가 «— → 요약» · 지움 «요약 → (삭제됨)» · 고침은 바뀐 칸마다 한 줄 «앞 값 → 뒤 값»(서버 이력도 칸마다 한 줄).
    요약 = 목록 줄 글에서 표시 이름을 뺀 나머지.
  */
  const pendingRecordLines = () => {
    const defs = hrRecordDefs(L, todayIso);
    const docTypes = optionsOf(L.hrDocTypeOptions);
    const relText = (r) => (L.hrRelation && L.hrRelation[r]) || r;
    const nameOf = {
      education: (r) => r.school,
      career: (r) => r.company,
      certifications: (r) => r.name,
      dependents: (r) => (r.name ? `${r.name}${r.relation ? `(${relText(r.relation)})` : ''}` : null),
      documents: (r) => r.fileName ?? r.file?.name ?? optionText(docTypes, r.docType),
    };
    const summaryOf = (kind, r) => {
      if (kind === 'documents') return optionText(docTypes, r.docType) || null;
      const head = kind === 'dependents' ? [r.name, relText(r.relation)] : [nameOf[kind](r)];
      const parts = defs[kind].render(r).split(' · ');
      const rest = parts.slice(0, head.length).join(' · ') === head.filter(Boolean).join(' · ') ? parts.slice(head.length) : parts;
      return rest.filter(Boolean).join(' · ') || null;
    };
    const cellText = (f, v) => {
      if (v === undefined || v === null || v === '') return null;
      if (f.options) return optionText(f.options, String(v));
      return String(v);
    };
    const rowsOf = (kind) => withSent((kind === 'dependents' ? data?.family?.dependents : data?.org?.[kind]) ?? [], recSent[kind]);
    /* 창 줄은 보내는 순서가 아니라 화면에 보이는 묶음 순서로(학력 → 경력 → 자격증 → 부양가족 → 증빙서류) */
    return ['education', 'career', 'certifications', 'dependents', 'documents'].flatMap((kind) => {
      const q = pendingOf(recPending[kind]);
      const byId = new Map(rowsOf(kind).map((r) => [r.id, r]));
      const fields = defs[kind]?.fields ?? [];
      return [
        ...Object.entries(q.updates).flatMap(([id, body]) => {
          const was = byId.get(id) ?? {};
          return fields
            .filter((f) => cellText(f, was[f.key]) !== cellText(f, ({ ...was, ...body })[f.key]))
            .map((f) => ({ kind, op: 'update', name: nameOf[kind](was) ?? null, before: cellText(f, was[f.key]), after: cellText(f, ({ ...was, ...body })[f.key]) }));
        }),
        ...q.adds.map((a) => ({ kind, op: 'add', name: nameOf[kind](a.body) ?? null, before: null, after: summaryOf(kind, a.body) })),
        ...q.deletes.map((id) => {
          const was = byId.get(id) ?? {};
          return { kind, op: 'delete', name: nameOf[kind](was) ?? null, before: summaryOf(kind, was), after: null };
        }),
      ];
    });
  };
  /*
    이번 저장에 «보낼 것» 목록 — `send` 와 같은 순서·같은 몸(pivit-work PW-2924 4회차). 앱이 [저장하기] 한 번을 서버에
    한 묶음(한 트랜잭션)으로 보낼 때 쓴다: 한 몫이라도 실패하면 아무것도 저장되지 않게. 증빙서류 «올리기»는 파일이라
    묶음에 못 싣는다 — `{ kind: 'documents', op: 'add' }` 로만 알려 앱이 묶음을 쓰지 않게 한다.
  */
  const pendingRequests = () => {
    const out = [];
    if (identityPatch) out.push({ type: 'identity', patch: identityPatch });
    for (const kind of RECORD_KINDS) {
      const q = pendingOf(recPending[kind]);
      if (kind !== 'documents') for (const [id, body] of Object.entries(q.updates)) out.push({ type: 'record', kind, op: 'update', id, body });
      for (const a of q.adds) out.push(kind === 'documents' ? { type: 'record', kind, op: 'add' } : { type: 'record', kind, op: 'add', body: a.body });
      for (const id of q.deletes) out.push({ type: 'record', kind, op: 'delete', id });
    }
    const t = pendingOf(trPending);
    for (const [id, body] of Object.entries(t.updates)) out.push({ type: 'training', op: 'update', id, body });
    for (const a of t.adds) out.push({ type: 'training', op: 'add', body: a.body });
    for (const id of t.deletes) out.push({ type: 'training', op: 'delete', id });
    if (benefits) out.push({ type: 'benefits', body: benefits.body });
    return out;
  };
  const flushRef = useRef(flush);
  const pendingRef = useRef({ lines: () => [], identityPatch: null, requests: () => [] });
  useEffect(() => {
    flushRef.current = flush;
    pendingRef.current = {
      lines: pendingRecordLines, identityPatch, requests: pendingRequests,
      identityFirst: lastDayGoesFirst ? { send: sendIdentityFirst, undo: undoIdentityFirst } : null,
    };
  });
  useEffect(() => {
    if (!editable || !registerFlush) return undefined;
    const fn = () => flushRef.current();
    /* 페이지가 [저장하기]를 시작할 때 읽는다(pivit-work PW-2924) — 이 부품이 실을 기록 줄과 보낼 신원 고침.
       신원 칸의 «이전 → 이후»는 화면이 짓지 않는다 — 앱이 서버에 «저장하지 않고 알리기»로 물어 이력과 같은 말로 받는다. */
    fn.lines = () => pendingRef.current.lines();
    fn.identityPatch = () => pendingRef.current.identityPatch;
    fn.requests = () => pendingRef.current.requests();
    fn.identityFirst = () => pendingRef.current.identityFirst;
    registerFlush(fn);
    return () => registerFlush(null);
  }, [editable, registerFlush]);

  const revealBankAccount = () => {
    setBankRevealState('loading');
    Promise.resolve(onRevealBankAccount(memberId))
      .then((r) => {
        const full = r?.bankAccount ?? '';
        setBankRevealed(full);
        setIdentityDraft((p) => ({ ...(p ?? {}), bankAccount: full }));
        setBankRevealState('idle');
      })
      .catch(() => setBankRevealState('error'));
  };
  const hideBankAccount = () => {
    setBankRevealed(null);
    setIdentityDraft((p) => ({ ...(p ?? {}), bankAccount: '' }));
  };

  /* 칸 하나 — 수정이면 입력칸, 읽기면 값(빈 값은 «—»). `show` 는 읽기 값 바꾸기, `edit` 은 입력칸에 더 줄 것. */
  const field = (key, label, { show, edit, digits } = {}) => (restricted.has(key) ? restrictedPair(label, key) : editable ? (
    <HrEditPair key={key} k={label} value={idDraft[key]} onChange={digits ? setIdDigits(key) : setIdField(key)} {...edit} />
  ) : (
    <HrPair key={key} k={label} v={show ? show(flat[key]) : flat[key]} />
  ));
  const yesNoField = (key, label) => (restricted.has(key) ? restrictedPair(label, key) : editable ? (
    <HrEditPair key={key} k={label} value={idDraft[key] ? 'yes' : 'no'} onChange={(v) => setIdField(key)(v === 'yes')} options={yesNo} />
  ) : (
    <HrPair key={key} k={label} v={flat[key] ? (L.hrYes || '예') : (L.hrNo || '아니오')} />
  ));

  const family = data?.family ?? {};
  const ec = family.emergencyContact ?? {};
  const org = data?.org ?? {};
  const recordDefs = hrRecordDefs(L, todayIso);
  /* [수정] 중 지우기는 페이지 [저장하기] 때 간다 — 확인 창이 «되살릴 수 없다» 대신 그 사실을 말하게 알린다(pivit-work PW-2924) */
  const confirmDeferred = confirmDelete ? (arg) => confirmDelete({ ...arg, deferred: true }) : undefined;
  const recordProps = (kind) => {
    if (!editable) return { confirmDelete, labels: L };
    const set = (fn) => setRecPending((prev) => ({ ...prev, [kind]: fn(prev[kind]) }));
    return {
      onSave: onSaveRecord ? (recordId, body) => { set((p) => pendingSave(p, recordId, body)); return Promise.resolve(); } : undefined,
      onDelete: onDeleteRecord ? (recordId) => { set((p) => pendingDelete(p, recordId)); return Promise.resolve(); } : undefined,
      confirmDelete: confirmDeferred,
      labels: L,
    };
  };
  const shownRows = (kind, rows) => {
    const sent = withSent(rows, recSent[kind]);
    return editable ? mergePending(sent, recPending[kind]) : sent;
  };

  const renderPerson = () => (
    <>
      <HrSection title={L.hrIdentity || '개인 신원'}>
        {!renderNames && field('lastName', L.hrLastName || '성')}
        {!renderNames && <HrPair k={L.hrNicknameEn || '영어 닉네임'} v={row?.nicknameEn} />}
        {/* 휴대폰 — 구성원 칸(member)이라 값과 바꾸기는 부르는 쪽이 준다(§3.2.2 «개인 신원 정보» 첫 칸) */}
        {phone && contact(phone.label, restricted.has('phone') ? restrictedPair(phone.label, 'phone') : editable && phone.onChange
          ? <HrEditPair key="phone" k={phone.label} value={phone.value ?? ''} onChange={phone.onChange} />
          : <HrPair key="phone" k={phone.label} v={phone.value} />)}
        {contact(L.hrPersonalEmail || '개인 이메일', field('personalEmail', L.hrPersonalEmail || '개인 이메일', { edit: { type: 'email' } }))}
        {kept(L.hrBirthDate || '생년월일', field('birthDate', L.hrBirthDate || '생년월일', { edit: { date: true, startView: 'year', max: todayIso, today: todayIso } }), 'birthDate')}
        {kept(L.hrGender || '성별', field('gender', L.hrGender || '성별', { show: (v) => optionText(genderOptions, v), edit: { options: genderOptions } }))}
        {kept(L.hrNationality || '국적', field('nationality', L.hrNationality || '국적', { show: (v) => axisValueLabel(valueLabels, 'nationality', v) }))}
        {archived ? (
          <HrArchivedPair k={L.hrAddress || '주소'} text={archivedText} />
        ) : restricted.has('address') ? restrictedPair(L.hrAddress || '주소', 'address') : editable ? (
          <>
            {field('addressPostalCode', L.hrAddressPostalCode || '우편번호')}
            {field('addressRegion', L.hrAddressRegion || '시 · 도')}
            {field('addressDistrict', L.hrAddressDistrict || '시군구 · 동')}
            {field('addressDetail', L.hrAddressDetail || '상세 주소')}
            {field('addressCountry', L.hrAddressCountry || '국가')}
          </>
        ) : (
          <HrPair k={L.hrAddress || '주소'} v={joinAddressLine(identity.address)} />
        )}
        {kept(L.hrMarital || '혼인 여부', <HrPair k={L.hrMarital || '혼인 여부'} v={codeLabel(L.hrMaritalOptions, family.maritalStatus)} />, 'maritalStatus')}
        {kept(L.hrEmergency || '비상연락처', <HrPair k={L.hrEmergency || '비상연락처'} v={[ec.name, ec.relation, ec.phone].filter(Boolean).join(' · ')} />, 'emergencyContact')}
        {kept(L.hrTshirtSize || '티셔츠 사이즈', <HrPair k={L.hrTshirtSize || '티셔츠 사이즈'} v={identity.tshirtSize} />)}
        {nationalIdEnabled && (closed.has('nationalId') ? (
          <HrArchivedPair
            k={L.hrNationalId || '주민등록번호'}
            text={<><IconLock size={12} /> {L.hrNationalIdLocked || '가장 민감한 정보(T3)라 본인과 어드민만 봅니다'}</>}
            testId="hr-closed-national-id"
            restricted
          />
        ) : kept(L.hrNationalId || '주민등록번호', (
          <HrNationalIdRow memberId={memberId} present={!!identity.nationalId?.present} onReveal={onRevealNationalId} labels={L} />
        )))}
      </HrSection>
      {/* 병역·장애 정보 — 개인 신원과 다른 묶음(§3.2-D «탭별 칸» «개인 신원 정보 / 병역·장애 정보(🔒)» · §3.2.2 표).
          보는 사람에게 닫혔으면(closedFields · 대표) 묶음째 그리지 않는다 */}
      {!closed.has('militaryService') && <HrSection title={L.hrMilitarySection || '병역·장애 정보'}>
        {archived ? (
          <>
            <HrArchivedPair k={L.hrMilitaryService || '병역'} text={archivedText} />
            <HrArchivedPair k={L.hrHasDisability || '장애 여부'} text={archivedText} />
            <HrArchivedPair k={L.hrIsVeteranFamily || '보훈 대상 여부'} text={archivedText} />
          </>
        ) : (
          <>
            {field('militaryService', L.hrMilitaryService || '병역', {
              show: (v) => militaryLabel(v, L.hrMilitaryOptions),
              edit: { options: L.hrMilitaryOptions || MILITARY_OPTIONS },
            })}
            {yesNoField('hasDisability', L.hrHasDisability || '장애 여부')}
            {restricted.has('disabilityInfo') ? restrictedPair(L.hrDisabilityInfo || '장애 정보', 'disabilityInfo') : editable ? (
              <HrEditPair
                k={L.hrDisabilityInfo || '장애 정보'}
                value={idDraft.hasDisability ? idDraft.disabilityInfo : ''}
                onChange={setIdField('disabilityInfo')}
                disabled={!idDraft.hasDisability}
              />
            ) : (
              <HrPair k={L.hrDisabilityInfo || '장애 정보'} v={flat.hasDisability ? flat.disabilityInfo : null} />
            )}
            {yesNoField('isVeteranFamily', L.hrIsVeteranFamily || '보훈 대상 여부')}
          </>
        )}
      </HrSection>}
    </>
  );

  /* «근무·고용» 고용 정보의 뒷부분 — 부르는 쪽 «고용 정보» 묶음(기산일 · 사번 · 고용형태 · 담당 HRBP) 바로 아래에 제목 없이 이어 붙는다 */
  /* 1일 소정근로시간 (pivit-work PW-3190 · admin-spec §3.2.2 «PW-3190 · PW-3194») — §3.2.2 표에서 기산일 다음 · 최초 입사일 앞이라
     이 묶음 맨 앞. 줄은 HrEditPair · 오류는 HrEditPairError 그대로, 두 칸은 같은 입력칸(.admin-emp-input). 읽기는 «6시간 30분» · 빈 값 «—». */
  const dailyWorkRow = () => {
    const D = dailyWork;
    if (!D) return null;
    const label = D.label || '1일 소정근로시간';
    if (archived) return <HrArchivedPair key="dailyWorkMinutes" k={label} text={archivedText} />;
    if (restricted.has('dailyWorkMinutes')) return restrictedPair(label, 'dailyWorkMinutes');
    if (!editable) {
      return <HrPair key="dailyWorkMinutes" k={label} v={dailyWorkText(D, flat.dailyWorkMinutes)} />;
    }
    const hasText = dwShown.hours !== '' || dwShown.minutes !== '';
    const empty = dwParsed.ok && dwParsed.minutes === null;
    const hint = [D.hint || '휴게를 뺀 하루 근무시간입니다. 휴가의 하루를 시간으로 바꿀 때 씁니다.', empty ? D.emptyHint || '비어 있으면 회사 1일 근무시간을 씁니다' : '']
      .filter(Boolean).join(' ');
    // 높이 · 글씨는 같은 창의 다른 칸(.admin-emp-input 42 · 14)과 같다 — 폭만 두 자리 숫자 칸으로 좁힌다
    const box = { width: 72 };
    return (
      <div key="dailyWorkMinutes" data-testid="hr-daily-work">
        <HrEditPair k={label}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-xs)', flex: 1, minWidth: 0 }}>
            <TextInput
              className="admin-emp-input"
              inputMode="numeric"
              value={dwShown.hours}
              invalid={dailyWorkBad}
              aria-label={`${label} ${D.hours || '시간'}`}
              data-testid="hr-daily-work-hours"
              onChange={(e) => setDailyWork({ ...dwShown, hours: e.target.value.trim() })}
              style={box}
            />
            <span className="admin-emp-manager-note">{D.hours || '시간'}</span>
            <TextInput
              className="admin-emp-input"
              inputMode="numeric"
              value={dwShown.minutes}
              invalid={dailyWorkBad}
              aria-label={`${label} ${D.minutes || '분'}`}
              data-testid="hr-daily-work-minutes"
              onChange={(e) => setDailyWork({ ...dwShown, minutes: e.target.value.trim() })}
              style={box}
            />
            <span className="admin-emp-manager-note">{D.minutes || '분'}</span>
          </span>
        </HrEditPair>
        {dailyWorkBad && (
          <HrEditPairError><span data-testid="hr-daily-work-error">{D.range || '0분보다 길고 24시간까지 넣을 수 있습니다'}</span></HrEditPairError>
        )}
        <HrEditPairNote testId="hr-daily-work-hint">{hint}</HrEditPairNote>
        {dwChanged && D.changeNotice && <HrEditPairNote testId="hr-daily-work-change">{D.changeNotice}</HrEditPairNote>}
        {hasText && (
          <HrEditPairNote>
            <Button variant="ghost" size="sm" data-testid="hr-daily-work-clear" onClick={() => setDailyWork({ hours: '', minutes: '' })}>
              {D.clear || '비우기: 회사 1일 근무시간 쓰기'}
            </Button>
          </HrEditPairNote>
        )}
      </div>
    );
  };

  const renderWork = () => (
    <>
      <HrSection>
        {dailyWorkRow()}
        {field('firstHireDate', L.hrFirstHireDate || '최초 입사일', { edit: { date: true } })}
        {yesNoField('isRehire', L.hrIsRehire || '재입사 여부')}
        {rehireDateBad && (
          <HrEditPairError><span data-testid="hr-rehire-date-error">{L.hrRehireDateOrder || '재입사자의 최초 입사일은 입사일보다 앞이어야 합니다. 날짜를 고쳐야 저장할 수 있습니다.'}</span></HrEditPairError>
        )}
        {kept(L.hrEmploymentTypeStartDate || '현 고용형태 시작일', field('employmentTypeStartDate', L.hrEmploymentTypeStartDate || '현 고용형태 시작일', { edit: { date: true } }))}
        {field('lastWorkingDate', L.hrLastWorkingDate || '마지막 출근일', { edit: { date: true } })}
        {!lastDayAfterResign && (lastDayBeforeHire || (editable && lastWorkingDateError)) && (
          <HrEditPairError><span data-testid="hr-last-working-date-error">{lastDayBeforeHire ? lastDayBeforeHireText : lastWorkingDateError}</span></HrEditPairError>
        )}
        {lastDayAfterResign && (
          <HrEditPairError><span data-testid="hr-last-working-date-error">{L.hrLastWorkingDateAfterResign || '마지막 출근일은 퇴사일보다 늦을 수 없습니다. 날짜를 고쳐야 저장할 수 있습니다.'}</span></HrEditPairError>
        )}
        {kept(L.hrWorkSchedule || '근무 일정', field('workSchedule', L.hrWorkSchedule || '근무 일정', {
          show: (v) => optionText(L.hrWorkScheduleOptions, v),
          edit: { options: L.hrWorkScheduleOptions || [] },
        }))}
      </HrSection>
    </>
  );

  const renderComp = () => (
    <>
      <HrSection title={L.hrPaySection || '급여 · 계좌'}>
        {archived ? (
          <ArchivedNote text={archivedText} testId="hr-archived-note" />
        ) : (
          <>
            {field('payType', L.hrPayType || '급여 유형', { show: (v) => optionText(L.hrPayTypeOptions, v), edit: { options: L.hrPayTypeOptions || [] } })}
            {field('payCycle', L.hrPayCycle || '급여 지급 주기', { show: (v) => optionText(L.hrPayCycleOptions, v), edit: { options: L.hrPayCycleOptions || [] } })}
            {/* 포괄 계약 시간 — §3.2.2 «보상 정보» 표에서 급여 지급 주기 다음 칸 */}
            {field('contractOvertime', L.hrContractOvertime || '포괄 계약 시간 · 초과', { digits: true, edit: { inputMode: 'numeric' } })}
            {field('contractHoliday', L.hrContractHoliday || '포괄 계약 시간 · 휴일', { digits: true, edit: { inputMode: 'numeric' } })}
            {field('contractNight', L.hrContractNight || '포괄 계약 시간 · 야간', { digits: true, edit: { inputMode: 'numeric' } })}
            {/* 실제 지급 식대(월) — §3.2.2 «보상 정보» 표에서 포괄 계약 시간 다음 칸(pivit-work PW-3323) */}
            <div>
              {field('mealAllowance', L.hrMealAllowance || '실제 지급 식대(월)', { edit: { inputMode: 'numeric' } })}
              {mealAllowanceBad && (
                <HrEditPairError>{L.hrPensionContributionInvalid || '금액은 소수점·단위 없는 정수로 적어 주세요.'}</HrEditPairError>
              )}
              {editable && <HrEditPairNote testId="hr-meal-allowance-hint">{L.hrMealAllowanceHint || MEAL_ALLOWANCE_HINT}</HrEditPairNote>}
            </div>
            <div>
              {field('targetBonus', L.hrTargetBonus || '타겟 보너스', {})}
              {targetBonusBad && (
                <HrEditPairError>{L.hrPensionContributionInvalid || '금액은 소수점·단위 없는 정수로 적어 주세요.'}</HrEditPairError>
              )}
            </div>
            {field('targetBonusStart', L.hrTargetBonusStart || '타겟 보너스 시작', { edit: { date: true } })}
            {field('targetBonusEnd', L.hrTargetBonusEnd || '타겟 보너스 종료', { edit: { date: true } })}
            {field('bankName', L.hrBankName || '은행명')}
            <HrBankAccountRow
              name={row?.name}
              bankAccount={identity.bankAccount}
              revealed={bankRevealed != null}
              state={bankRevealState}
              value={editable ? idDraft.bankAccount : bankRevealed ?? ''}
              onChange={setIdField('bankAccount')}
              onReveal={onRevealBankAccount ? revealBankAccount : undefined}
              onHide={hideBankAccount}
              labels={L}
              readOnly={!editable}
            />
          </>
        )}
      </HrSection>
      {/* 복리후생도 퇴직 처리가 끝나면 따로 보관한다 (pivit-work PW-4188 · 퇴사 정책 v1.74 §3-C) */}
      {onLoadBenefits && archived && <HrArchivedSection title={L.hrBenefits || '복리후생'} text={archivedText} />}
      {onLoadBenefits && !archived && (
        <HrBenefitsSection
          memberId={memberId}
          cacheScope={onLoad}
          saved={benefitsSaved}
          labels={L}
          onLoad={onLoadBenefits}
          onSave={editable ? onSaveBenefits : undefined}
          onDraftChange={editable && onSaveBenefits ? setBenefits : undefined}
        />
      )}
    </>
  );

  const docs = (org.documents ?? []);
  const renderRecords = () => (
    <>
      {/* «추가 · 삭제는 [수정]에서 할 수 있어요»는 읽기에서 묶음마다 줄 아래(HrSection · PW-3012) */}
      {/* 열람이 막힌 학력은 묶음을 그리지 않는다 — 상세 페이지 «기록 › 학력» 줄이 이미 «열람 권한 없음» 한 줄이라
          여기 또 그리면 같은 글이 두 번 보인다(pivit-work PW-3556 · 코어 §4-0 «목록 대신 그 한 줄») */}
      {restricted.has('education') && !archived ? null : archived ? (
        <HrSection title={L.hrEducation || '학력'}>
          <ArchivedNote text={archivedText} testId="hr-archived-note" />
        </HrSection>
      ) : (
        <HrRecordListSection {...recordDefs.education} items={shownRows('education', org.education ?? [])} {...recordProps('education')} />
      )}
      {archived
        ? <HrArchivedSection title={L.hrCareer || '경력'} text={archivedText} />
        : restricted.has('career') ? <HrRestrictedSection title={L.hrCareer || '경력'} text={restrictedText} />
        : <HrRecordListSection {...recordDefs.career} items={shownRows('career', org.career ?? [])} {...recordProps('career')} />}
      {archived
        ? <HrArchivedSection title={L.hrCert || '자격증'} text={archivedText} />
        : restricted.has('certifications') ? <HrRestrictedSection title={L.hrCert || '자격증'} text={restrictedText} />
        : <HrRecordListSection {...recordDefs.certifications} items={shownRows('certifications', org.certifications ?? [])} {...recordProps('certifications')} />}
      {onLoadTrainings && archived && <HrArchivedSection title={L.hrTrainings || '수료한 교육 과정'} text={archivedText} />}
      {onLoadTrainings && !archived && restricted.has('trainings') && <HrRestrictedSection title={L.hrTrainings || '수료한 교육 과정'} text={restrictedText} />}
      {onLoadTrainings && !archived && !restricted.has('trainings') && (
        <HrTrainingsSection
          reloadKey={trEpoch}
          sent={trSent}
          onReloaded={(key) => setTrSent((prev) => dropSent(prev, trReloadUpTo.current[key] ?? -1))}
          cacheScope={onLoad}
          memberId={memberId}
          labels={L}
          onLoad={onLoadTrainings}
          onAdd={editable ? onAddTraining : undefined}
          onUpdate={editable ? onUpdateTraining : undefined}
          onDelete={editable ? onDeleteTraining : undefined}
          confirmDelete={confirmDelete}
          pending={editable ? trPending : undefined}
          onPendingChange={editable ? setTrPending : undefined}
        />
      )}
      {!closed.has('dependents') && (archived ? <HrArchivedSection title={L.hrDependents || '부양가족'} text={archivedText} /> : restricted.has('dependents') ? <HrRestrictedSection title={L.hrDependents || '부양가족'} text={restrictedText} /> : (
        <HrRecordListSection {...recordDefs.dependents} items={shownRows('dependents', family.dependents ?? [])} {...recordProps('dependents')} />
      ))}
      {!closed.has('documents') && archived && <HrArchivedSection title={L.hrDocuments || '증빙서류'} text={archivedText} />}
      {!closed.has('documents') && !archived && restricted.has('documents') && <HrRestrictedSection title={L.hrDocuments || '증빙서류'} text={restrictedText} />}
      {!closed.has('documents') && !archived && !restricted.has('documents') && <HrDocumentsSection
        title={L.hrDocuments || '증빙서류'}
        items={editable ? shownRows('documents', docs).map((d) => (d.__pending ? { ...d, fileName: d.file?.name ?? '' } : d)) : docs}
        docTypeOptions={optionsOf(L.hrDocTypeOptions)}
        emptyText={L.hrDocumentsEmpty || '첨부된 서류가 없습니다.'}
        labels={L}
        onUpload={editable && onUploadDocument
          ? (arg) => { setRecPending((prev) => ({ ...prev, documents: pendingSave(prev.documents, null, arg) })); return Promise.resolve(); }
          : undefined}
        checkFile={checkDocumentFile}
        onDownload={onDownloadDocument ? (doc) => onDownloadDocument(memberId, doc) : undefined}
        onDelete={recordProps('documents').onDelete}
        confirmDelete={recordProps('documents').confirmDelete}
      />}
    </>
  );

  const body = { person: renderPerson, work: renderWork, comp: renderComp, records: renderRecords }[part];
  return (
    <HrRowLook.Provider value={!editable}>
    {/* [수정]이 없으면(읽기만 하는 사람 · 대표) 안내도 없다 — 상세 페이지는 canStartEdit(=canEdit), 안 넘기면 기록 쓰기 콜백으로(pivit-work PW-3583) */}
    <HrReadHint.Provider value={part === 'records' && !editable && (canStartEdit ?? Boolean(onSaveRecord || onDeleteRecord || onUploadDocument)) ? (L.recordsEditHint || '추가 · 삭제는 [수정]에서 할 수 있어요') : null}>
    <div className="adm-hr-body" data-testid={`hr-inline-${part}`}>
      {/* 구성원 상세 «인사 정보» 이름 칸 — 성 · 영어 닉네임을 부르는 쪽 이름 묶음 안에 끼운다(§3.2-D «탭별 칸» · PW-2797).
          이름 칸은 HR 정보를 불러오는 동안 · 못 불러와도 보여야 해서 아래 불러오기 갈래 밖에 둔다. */}
      {/* 값 · 바꾸기만 넘기고 칸 모양은 부르는 쪽 이름 칸 모양(라벨 위 · 같은 폭 입력칸)으로 그린다 */}
      {part === 'person' && renderNames && renderNames({
        lastName: {
          label: L.hrLastName || '성',
          value: data && !error ? (editable ? idDraft.lastName : flat.lastName) ?? '' : '',
          onChange: editable && data && !error ? setIdField('lastName') : undefined,
        },
        nicknameEn: { label: L.hrNicknameEn || '영어 닉네임', value: row?.nicknameEn ?? '' },
      })}
      {part === 'person' && renderNames && namesTail}
      {loading ? (
        <LoadingState>{L.loading || '불러오는 중…'}</LoadingState>
      ) : error ? (
        <div style={{ padding: 24, textAlign: 'center', color: T.muted, fontSize: 13 }}>{L.hrProfileError || 'HR 기록을 불러오지 못했습니다.'}</div>
      ) : body ? body() : null}
    </div>
    </HrReadHint.Provider>
    </HrRowLook.Provider>
  );
}

// ── 수료한 교육 과정 (PW-920 재작업 · 코어 §1-3-g 81번) ─────────────────────
// 한 사람에 여러 건이 쌓인다. 줄마다 고치기·지우기, 아래 한 줄로 추가한다.
// 실패는 전역 오류 화면으로 튕기지 않고 이 묶음 안에 알린다 — 적던 값이 날아가지 않게.
const EMPTY_TRAINING = { courseName: '', provider: '', completedAt: '', note: '' };

/**
 * `pending`·`onPendingChange` 를 주면(pivit-work PW-2797 구성원 상세 [수정]) 더하기·고치기·지우기를 보내지 않고
 * 그 버퍼에만 담는다 — 보이는 목록은 불러온 줄 + 버퍼. 보내기는 부모가 페이지 [저장] 때 한다.
 */
function HrTrainingsSection({ memberId, labels, onLoad, onAdd, onUpdate, onDelete, confirmDelete, pending, onPendingChange, cacheScope, reloadKey = 0, sent, onReloaded }) {
  const deferred = typeof onPendingChange === 'function';
  const L = labels || {};
  // 읽기로 붙을 때는 방금 불러온 줄로 먼저 그린다(위 recentLoad · pivit-work PW-2924)
  const [rows, setRows] = useState(() => (deferred ? null : recentLoad(cacheScope, 'trainings', memberId)));
  const [loadError, setLoadError] = useState(false);
  const [form, setForm] = useState(EMPTY_TRAINING);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  /* 저장 뒤 다시 불러올 때(reloadKey)는 지금 줄을 둔 채 받는다 — 다시 붙이면 «불러오는 중»으로 비었다(pivit-work PW-2924 7회차).
     받으면 «보냈지만 아직 못 받은 줄»(sent)을 부모가 비운다 — 같은 렌더에서 바뀌어 두 번 보이지 않는다 */
  useEffect(() => {
    let alive = true;
    Promise.resolve(onLoad(memberId))
      .then((r) => {
        const list = Array.isArray(r) ? r : [];
        rememberLoad(cacheScope, 'trainings', memberId, list);
        if (alive) { setRows(list); setLoadError(false); if (reloadKey) onReloaded?.(reloadKey); }
      })
      .catch(() => { if (alive) { setRows((prev) => prev ?? []); setLoadError(true); } });
    return () => { alive = false; };
  }, [memberId, onLoad, reloadKey]);

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      forgetLoad(cacheScope, memberId);
      const next = await fn();
      if (Array.isArray(next)) setRows(next);
      return true;
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      setError(appFailureText(e, L.hrRecordSaveError || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const body = {
      courseName: form.courseName.trim(),
      provider: form.provider.trim() || null,
      completedAt: form.completedAt || null,
      note: form.note.trim() || null,
    };
    if (deferred) {
      onPendingChange(pendingSave(pending, editingId, body));
      setForm(EMPTY_TRAINING);
      setEditingId(null);
      return;
    }
    const ok = await run(() => (editingId ? onUpdate(memberId, editingId, body) : onAdd(memberId, body)));
    if (ok) { setForm(EMPTY_TRAINING); setEditingId(null); }
  };
  const startEdit = (r) => {
    setEditingId(r.id);
    setForm({ courseName: r.courseName ?? '', provider: r.provider ?? '', completedAt: r.completedAt ?? '', note: r.note ?? '' });
    setError('');
  };
  const cancelEdit = () => { setEditingId(null); setForm(EMPTY_TRAINING); };

  const canEdit = Boolean(onAdd);
  const base = withSent(rows ?? [], sent);
  const list = deferred ? mergePending(base, pending) : base;
  return (
    <HrSection title={L.hrTrainings || '수료한 교육 과정'} count={list.length}>
      <div data-testid="hr-trainings">
        {rows === null ? (
          <LoadingState size="inline">{L.loading || '불러오는 중…'}</LoadingState>
        ) : loadError ? (
          <div style={{ fontSize: 12, color: '#DC2626', padding: '4px 0' }} role="alert">{L.hrTrainingsLoadError || '교육 기록을 불러오지 못했습니다.'}</div>
        ) : list.length === 0 ? (
          <p className="adm-hr-empty">{L.hrTrainingsEmpty || '등록된 교육 과정이 없습니다.'}</p>
        ) : (
          <div className="adm-hr-list">
            {list.map((r) => (
              <div
                key={r.id}
                data-testid="hr-training-row"
                className={`adm-hr-card${editingId === r.id ? ' is-editing' : ''}`}
              >
                {/* 수료일이 없으면 날짜 자리를 비운다 (PW-942). 「이수 중」으로 적으면 초대 CSV 처럼
                    과정명만 받은 기록이 수료하지 않은 것처럼 읽힌다 — 칸 이름이 「수료한 교육 과정」이다. */}
                <HrCardText text={[r.courseName, r.provider, r.completedAt ? `${L.hrTrainingCompletedPrefix || '수료'} ${r.completedAt}` : null, r.note].filter(Boolean).join(' · ')} />
                {canEdit && onUpdate && (
                  <button type="button" className="admin-emp-btn is-secondary is-sm" onClick={() => startEdit(r)} disabled={busy}>
                    {L.hrRecordEdit || '고치기'}
                  </button>
                )}
                {canEdit && onDelete && (
                  <button type="button" className="admin-emp-btn is-danger-ghost is-sm" onClick={async () => {
                    if (!r.__pending && confirmDelete && !(await confirmDelete({ kind: 'training', label: r.courseName, ...(deferred ? { deferred: true } : {}) }))) return;
                    if (deferred) {
                      onPendingChange(pendingDelete(pending, r.id));
                      if (editingId === r.id) cancelEdit();
                      return;
                    }
                    await run(() => onDelete(memberId, r.id));
                  }} disabled={busy} aria-label={`${L.hrRecordDelete || '지우기'} ${r.courseName}`}>
                    {L.hrRecordDelete || '지우기'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {canEdit && !loadError && (
          <HrAddCard
            title={editingId ? `${L.hrTrainings || '수료한 교육 과정'} ${L.hrRecordEdit || '고치기'}` : (L.hrTrainingAdd || '교육 과정 추가')}
            error={error || null}
            actions={
              <>
                {editingId && (
                  <Button variant="secondary" onClick={cancelEdit} disabled={busy}>
                    {L.hrRecordCancel || '취소'}
                  </Button>
                )}
                <Button
                  variant="primary"
                  data-testid="hr-training-submit"
                  onClick={submit}
                  disabled={busy || !form.courseName.trim()}
                >
                  {editingId ? (L.hrRecordSave || '저장') : (L.hrTrainingAdd || '교육 과정 추가')}
                </Button>
              </>
            }
          >
            <HrEditPair card k={L.hrTrainingCourse || '과정명'} value={form.courseName} onChange={(v) => setForm((f) => ({ ...f, courseName: v }))} maxLength={200} />
            {/* 과정명·교육기관·수료일 순서 (admin-spec §3.2.10 · W69). */}
            <HrEditPair card k={L.hrTrainingProvider || '교육기관'} value={form.provider} onChange={(v) => setForm((f) => ({ ...f, provider: v }))} maxLength={200} />
            <HrEditPair card k={L.hrTrainingCompletedAt || '수료일'} date value={form.completedAt} onChange={(v) => setForm((f) => ({ ...f, completedAt: v }))} />
            <HrEditPair card k={L.hrTrainingNote || '메모'} value={form.note} onChange={(v) => setForm((f) => ({ ...f, note: v }))} maxLength={200} />
          </HrAddCard>
        )}
      </div>
    </HrSection>
  );
  }

// ── HR 기록 창의 다건 5종 (W63 · arch-core-data-model §2-B · admin-spec §3.2.4) ──────
// 학력·경력·자격증·부양가족·인사서류는 «HR 이 먼저 넣고 본인이 보완»한다. 종전 창은 목록을
// 보여 주기만 해서 HR 이 넣을 길이 없었다. 줄마다 고치기·지우기, 아래 칸으로 추가한다 —
// 같은 창의 「수료한 교육 과정」(HrTrainingsSection)과 같은 모양이다.
//
// 저장이 실패하면 이 묶음 안에 알리고 적던 값은 그대로 둔다. 남의 기록을 고칠 때 묻는
// 변경 사유는 소비자가 묻는다(onSave/onDelete 가 사유 창까지 끝낸 뒤 돌아온다) — 사유를
// 물었다가 취소하면 onSave 가 거절로 끝나고, 그때도 적던 값은 남는다.


/** 필수 칸 — `required` 가 함수면 지금 폼 값으로 정한다(학위가 고졸이면 전공은 비워도 된다 · pivit-work PW-2714). */
const isRequired = (field, form) =>
  typeof field.required === 'function' ? !!field.required(form) : !!field.required;

/** 칸 정의의 빈 값으로 폼을 만든다 — `defaultValue` 가 있는 칸은 그 값으로 연다. */
const emptyForm = (fields) => Object.fromEntries(fields.map((f) => [f.key, f.defaultValue ?? '']));

/** 서버가 준 줄을 폼 값으로 — 논리값은 'true'/'false' 글자로 담는다(select 칸). */
const formOf = (fields, row) =>
  Object.fromEntries(
    fields.map((f) => {
      const v = row?.[f.key];
      if (f.kind === 'boolean') return [f.key, v === true ? 'true' : v === false ? 'false' : ''];
      return [f.key, v ?? ''];
    }),
  );

/** 폼 값을 보낼 본문으로 — 빈 칸은 보내지 않는다(고칠 때 «보낸 것만» 바뀐다). */
const bodyOf = (fields, form, editing) => {
  const body = {};
  for (const f of fields) {
    const raw = typeof form[f.key] === 'string' ? form[f.key].trim() : form[f.key];
    if (raw === '' || raw == null) {
      // 고칠 때 비운 선택 칸은 null 로 보내 지운다. 넣을 때는 아예 싣지 않는다.
      if (editing && !isRequired(f, form)) body[f.key] = null;
      continue;
    }
    body[f.key] = f.kind === 'boolean' ? raw === 'true' : raw;
  }
  return body;
  };

/**
 * @param {object} props
 * @param {string} props.title 묶음 제목(건수는 여기서 붙인다)
 * @param {string} props.testId `data-testid` 접두
 * @param {Array} props.items 서버가 준 줄
 * @param {Array<{key:string,label:string,required?:boolean|((form:Object)=>boolean),kind?:'boolean'|'date',options?:Array,placeholder?:string}>} props.fields
 * @param {(row:object)=>string} props.render 줄 한 줄 글
 * @param {(row:object)=>string} props.nameOf 지우기 확인·버튼 이름에 쓰는 이름
 * @param {string} props.emptyText
 * @param {string} props.addLabel
 * @param {(recordId:string|null, body:object)=>Promise} [props.onSave] 없으면 읽기 전용
 * @param {(recordId:string)=>Promise} [props.onDelete]
 * @param {(arg:{kind:string,label:string,deferred?:boolean})=>Promise<boolean>} [props.confirmDelete] `deferred`: 저장 때 지워짐(pivit-work PW-2924)
 * @param {string} props.kind confirmDelete 에 넘기는 종류
 * @param {object} props.labels
 */
/**
 * 기간 칸(입사·퇴사, 입학·졸업)이 거꾸로인가 — 내 설정 경력·학력의 «종료가 시작보다 빠름»과 같은 연·월 비교
 * (pivit-work PW-2218). 이 창의 기간 칸은 안내 글자만 `YYYY-MM` 인 자유 입력이라 `2010.3`·`2010-03-01` 도 읽는다.
 * 못 읽는 값은 견주지 않는다.
 */
const periodMonthOf = (value) => {
  const m = /^(\d{4})[-./\s]?(\d{1,2})(?:[-./\s]?\d{1,2})?\.?$/.exec(String(value ?? '').trim());
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return null;
  return Number(m[1]) * 12 + Number(m[2]) - 1;
};
const PERIOD_KEYS = ['from', 'to'];
const periodReversed = (form) => {
  const from = periodMonthOf(form.from);
  const to = periodMonthOf(form.to);
  return from !== null && to !== null && to < from;
};

function HrRecordListSection({
  title, testId, items, fields, render, nameOf, emptyText, addLabel,
  onSave, onDelete, confirmDelete, kind, labels, periodError,
  // periodKeys — 기간 칸 [시작, 끝] 이름(기본 입사·퇴사 from·to) · periodReversedOf(form) — 거꾸로 판정(기본 연·월 비교)
  periodKeys = PERIOD_KEYS, periodReversedOf = periodReversed,
  // ruleError(form) → { key, message } | null — 서버가 거절할 칸 값. 주면 그 칸 아래 띄우고 저장을 막는다(PW-2942).
  // ruleKeys — 고치기로 연 줄에서 이 칸을 안 건드리면 ruleError 를 보지 않는다(서버도 그때는 안 본다).
  // normalize(form) → form — 칸을 바꿀 때마다 거친다(재학이면 졸업일 비우기).
  // ruleValueOf(key, value) — 서버에 실려 갈 모양. «안 건드림»은 이 값이 연 때의 서버 값과 같은지로 본다.
  // formatError(form) — 안 건드린 옛 줄이라도 서버가 늘 보는 모양 검사(입학·졸업 YYYY-MM)
  ruleError, ruleKeys, ruleValueOf, normalize, formatError,
}) {
  const L = labels || {};
  const [form, setForm] = useState(() => emptyForm(fields));
  const [editingId, setEditingId] = useState(null);
  // 고치기 시작할 때의 기간 — 규칙 전에 거꾸로 저장된 줄은 기간을 안 건드린 저장(회사명만 고침)까지 막지 않는다
  const [editingPeriod, setEditingPeriod] = useState(null);
  // 고치기 시작할 때의 규칙 칸 값 — 안 건드린 줄은 ruleError 로 막지 않는다
  const [editingRule, setEditingRule] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      return true;
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      setError(appFailureText(e, L.hrRecordSaveError || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  // 서버(updateEducation)는 규칙 칸 다섯 중 하나라도 «실려 갈 값»이 DB 값과 다르면 규칙을 다 본다 — 화면도 같은 기준
  const sentOf = (k) => (ruleValueOf ? ruleValueOf(k, form[k]) : String(form[k] ?? ''));
  const ruleUntouched = Boolean(editingRule) && (ruleKeys ?? []).every((k) => sentOf(k) === editingRule[k]);
  const missing = fields.some((f) => isRequired(f, form) && !(f.ruleRequired && ruleUntouched) && !String(form[f.key] ?? '').trim());
  // periodError — 기간 칸이 거꾸로일 때 «종료» 칸 아래 띄울 문구. 주면 그때 저장을 막는다(PW-2218).
  // 규칙 칸이 있는 묶음(학력)은 «거꾸로»도 서버처럼 다섯 칸 기준으로 본다 — 상태만 바꿔도 서버는 거꾸로를 거절한다
  const [periodFromKey, periodToKey] = periodKeys;
  const periodUntouched = ruleKeys ? ruleUntouched : editingPeriod
    && String(form[periodFromKey] ?? '') === editingPeriod.from && String(form[periodToKey] ?? '') === editingPeriod.to;
  const reversed = Boolean(periodError) && !periodUntouched && periodReversedOf(form);
  const rule = ruleError && !ruleUntouched ? ruleError(form) : (formatError ? formatError(form) : null);
  // 거꾸로 안내가 졸업(예정) 아래 있으면 같은 칸 안내는 하나만 — 범위 안내는 날짜를 고친 뒤에 나온다
  const ruleShown = rule && !(reversed && rule.key === 'to') ? rule : null;
  const submit = async () => {
    const ok = await run(() => onSave(editingId, bodyOf(fields, normalize ? normalize(form) : form, Boolean(editingId))));
    if (ok) { setForm(emptyForm(fields)); setEditingId(null); setEditingPeriod(null); setEditingRule(null); }
  };
  const startEdit = (r) => {
    const next = formOf(fields, r);
    setEditingId(r.id);
    setEditingPeriod({ from: String(next[periodFromKey] ?? ''), to: String(next[periodToKey] ?? '') });
    // 서버는 «같은 연월이면 안 바뀜»으로 본다(옛 줄 2000.03 = 2000-03 · pivit-work PW-2942 2회차) — 연 때 값도 실려 갈 모양으로 적어 둔다
    setEditingRule(ruleKeys ? Object.fromEntries(ruleKeys.map((k) => [k, ruleValueOf ? ruleValueOf(k, next[k]) : String(next[k] ?? '')])) : null);
    setForm(normalize ? normalize(next) : next);
    setError('');
  };
  const cancelEdit = () => { setEditingId(null); setEditingPeriod(null); setEditingRule(null); setForm(emptyForm(fields)); };
  const set = (key) => (v) => setForm((f) => {
    const next = { ...f, [key]: v };
    return normalize ? normalize(next) : next;
  });

  const list = items ?? [];
  return (
    <HrSection title={title} count={list.length}>
      <div data-testid={testId}>
        {list.length === 0 ? (
          <p className="adm-hr-empty">{emptyText}</p>
        ) : (
          <div className="adm-hr-list">
            {list.map((r) => (
              <div
                key={r.id}
                data-testid={`${testId}-row`}
                className={`adm-hr-card${editingId === r.id ? ' is-editing' : ''}`}
              >
                <HrCardText text={render(r)} />
                {onSave && (
                  <button type="button" className="admin-emp-btn is-secondary is-sm" onClick={() => startEdit(r)} disabled={busy} aria-label={`${L.hrRecordEdit || '고치기'} ${nameOf(r)}`}>
                    {L.hrRecordEdit || '고치기'}
                  </button>
                )}
                {onDelete && (
                  <button type="button" className="admin-emp-btn is-danger-ghost is-sm" onClick={async () => {
                    // 아직 안 보낸 줄(PW-2797 수정 중 더한 줄)은 묻지 않고 바로 뺀다
                    if (!r.__pending && confirmDelete && !(await confirmDelete({ kind, label: nameOf(r) }))) return;
                    await run(() => onDelete(r.id));
                  }} disabled={busy} aria-label={`${L.hrRecordDelete || '지우기'} ${nameOf(r)}`}>
                    {L.hrRecordDelete || '지우기'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {onSave && (
          <HrAddCard
            title={editingId ? `${title} ${L.hrRecordEdit || '고치기'}` : addLabel}
            error={error || null}
            actions={
              <>
                {editingId && (
                  <Button variant="secondary" onClick={cancelEdit} disabled={busy}>
                    {L.hrRecordCancel || '취소'}
                  </Button>
                )}
                <Button
                  variant="primary"
                  data-testid={`${testId}-submit`}
                  onClick={submit}
                  disabled={busy || missing || reversed || Boolean(rule)}
                >
                  {editingId ? (L.hrRecordSave || '저장') : addLabel}
                </Button>
              </>
            }
          >
            {fields.map((f) => (
              <HrEditPair
                card
                key={f.key}
                k={isRequired(f, form) ? `${f.label} *` : f.label}
                value={form[f.key]}
                onChange={set(f.key)}
                date={f.kind === 'date'}
                startView={f.startView}
                max={f.max}
                today={f.today}
                options={f.options}
                clearable={f.defaultValue == null}
                placeholder={typeof f.disabled === 'function' && f.disabled(form) ? (f.disabledPlaceholder ?? f.placeholder) : f.placeholder}
                disabled={typeof f.disabled === 'function' ? f.disabled(form) : false}
                maxLength={f.maxLength}
              />
            )).flatMap((pair, i) => {
              // 마지막 출근일 안내(hr-last-working-date-error)와 같은 자리 — 고칠 칸 바로 아래, 칸 왼쪽 끝에서
              const key = fields[i].key;
              const out = [pair];
              if (reversed && key === periodToKey) {
                out.push(
                  <div key="period-error" className="adm-hr-add-pair" role="alert" data-testid={`${testId}-period-error`}>
                    <span className="adm-hr-pair-k" aria-hidden="true" />
                    <span className="adm-hr-add-error"><AlertCircleGlyph size={14} />{periodError}</span>
                  </div>,
                );
              }
              if (ruleShown && ruleShown.key === key) {
                out.push(
                  <div key="rule-error" className="adm-hr-add-pair" role="alert" data-testid={`${testId}-rule-error`}>
                    <span className="adm-hr-pair-k" aria-hidden="true" />
                    <span className="adm-hr-add-error"><AlertCircleGlyph size={14} />{ruleShown.message}</span>
                  </div>,
                );
              }
              return out;
            })}
          </HrAddCard>
        )}
      </div>
    </HrSection>
  );
}

/**
 * 인사서류 — 종류를 고르고 파일을 올린다. 고치기는 없다(다시 올리고 옛 것을 지운다).
 * 파일 이름을 누르면 내려받는다. 보는 사람이 받을 수 없는 서류(downloadLockedHint · adminOnly)는 이름만 두고 그 까닭을 아래에 보인다(pivit-work PW-3323).
 * 지울 수 없는 서류(deleteLockedHint)는 고칠 때 지우는 단추 대신 그 까닭을 같은 글로 보인다(pivit-work PW-4364).
 */
function HrDocumentsSection({
  title, items, docTypeOptions, emptyText, onUpload, onDownload, onDelete, confirmDelete, labels,
  /* (file) => 막는 글 | null — 글이 오면 그 파일을 잡지 않고 칸 아래 오류 줄에 띄운다(pivit-work PW-3323) */
  checkFile,
}) {
  const L = labels || {};
  const [docType, setDocType] = useState('');
  const [file, setFile] = useState(null);
  const [inputKey, setInputKey] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const typeLabel = (v) => docTypeOptions?.find((o) => o.value === v)?.label ?? v;

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      return true;
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      setError(appFailureText(e, L.hrRecordSaveError || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const pick = (picked) => {
    const refused = picked && checkFile ? checkFile(picked) : null;
    if (refused) {
      setError(refused);
      setFile(null);
      setInputKey((k) => k + 1);
      return;
    }
    setError('');
    setFile(picked);
  };
  const upload = async () => {
    const ok = await run(() => onUpload({ docType, file }));
    if (ok) { setDocType(''); setFile(null); setInputKey((k) => k + 1); }
  };

  const list = items ?? [];
  const lockedHint = (d) => d.downloadLockedHint || (d.adminOnly ? (L.hrDocAdminOnly || '주민등록번호 칸이 든 서식은 어드민만 내려받을 수 있습니다') : null);
  return (
    <HrSection title={title} count={list.length}>
      <div data-testid="hr-documents">
        {list.length === 0 ? (
          <p className="adm-hr-empty">{emptyText}</p>
        ) : (
          <div className="adm-hr-list">
            {list.map((d) => (
              <div key={d.id} data-testid="hr-documents-row" className="adm-hr-card">
                <span className="adm-hr-card-text">
                  <span className="adm-hr-card-title">
                    {lockedHint(d) ? (
                      <span data-testid="hr-documents-locked" title={lockedHint(d)}>{d.fileName}</span>
                    ) : onDownload && !d.__pending ? (
                      <button type="button" className="admin-emp-btn" onClick={() => onDownload(d)} style={{ fontSize: 12, padding: 0, border: 'none', background: 'none', color: '#4F46E5', textDecoration: 'underline' }}>
                        {d.fileName}
                      </button>
                    ) : d.fileName}
                  </span>
                  {[typeLabel(d.docType), d.uploadedAt].some(Boolean) && <span className="adm-hr-card-sep"> · </span>}
                  <span className="adm-hr-card-sub">{[typeLabel(d.docType), d.uploadedAt].filter(Boolean).join(' · ')}</span>
                  {lockedHint(d) && (
                    <span data-testid="hr-documents-locked-hint" style={{ display: 'block', marginTop: 'var(--spacing-xxs)', fontSize: 13, lineHeight: '20px', color: 'var(--text-secondary)' }}>
                      {lockedHint(d)}
                    </span>
                  )}
                  {onDelete && d.deleteLockedHint && (
                    <span data-testid="hr-documents-delete-locked-hint" style={{ display: 'block', marginTop: 'var(--spacing-xxs)', fontSize: 13, lineHeight: '20px', color: 'var(--text-secondary)' }}>
                      {d.deleteLockedHint}
                    </span>
                  )}
                </span>
                {onDelete && !d.deleteLockedHint && (
                  <button type="button" className="admin-emp-btn is-danger-ghost is-sm" onClick={async () => {
                    if (!d.__pending && confirmDelete && !(await confirmDelete({ kind: 'documents', label: d.fileName }))) return;
                    await run(() => onDelete(d.id));
                  }} disabled={busy} aria-label={`${L.hrRecordDelete || '지우기'} ${d.fileName}`}>
                    {L.hrRecordDelete || '지우기'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {onUpload && (
          <HrAddCard
            title={L.hrDocUpload || '서류 올리기'}
            error={error || null}
            actions={
              <Button variant="primary" data-testid="hr-documents-submit" onClick={upload} disabled={busy || !docType || !file}>
                {L.hrDocUpload || '서류 올리기'}
              </Button>
            }
          >
            <HrEditPair card k={`${L.hrDocType || '서류 종류'} *`} value={docType} onChange={setDocType} options={docTypeOptions || []} />
            {/* 브라우저 기본 파일 버튼(«Choose File / No file chosen»)은 브라우저 언어로 나온다 — 다른 화면의 파일
                올리기와 같은 공용 끌어놓기 칸을 쓴다. 칸 글이 고른 파일 이름을 보인다 (pivit-work PW-2693 · 커트 ⑤). */}
            <div className="adm-hr-add-pair is-top">
              <span className="adm-hr-pair-k">{`${L.hrDocFile || '파일'} *`}</span>
              <div className="adm-hr-add-file">
                <CsvDropZone
                  key={inputKey}
                  dragging={dragging}
                  title={file ? file.name : (L.hrDocFilePick || '파일을 끌어다 놓거나 눌러서 고르세요')}
                  hint={L.hrDocHint || 'pdf · jpg · png · webp, 10MB 까지'}
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  inputTestId="hr-documents-file"
                  testId="hr-documents-drop"
                  onFileChange={(e) => pick(e.target.files?.[0] ?? null)}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const dropped = e.dataTransfer?.files?.[0];
                    if (dropped) pick(dropped);
                  }}
                />
              </div>
            </div>
          </HrAddCard>
        )}
      </div>
    </HrSection>
  );
}

// ── 복리후생 (PW-920 재작업 · 코어 §1-3-g 87~91번) ─────────────────────────
// 한 사람에 한 벌이라 다섯 칸을 한 번에 저장한다. 서버는 «보낸 것이 전부»로 덮으므로
// 비운 칸은 지워진다. 기타 복리후생은 회사마다 항목이 달라 이름·값 줄로 쌓는다.
const EMPTY_BENEFIT = { healthInsuranceProvider: '', planType: '', pensionContribution: '', stockOptions: '', otherBenefits: [] };

const benefitDraftOf = (b) => ({
  healthInsuranceProvider: b?.healthInsuranceProvider ?? '',
  planType: b?.planType ?? '',
  // numeric 은 `350000.00` 처럼 올 수 있다 — 칸에는 정수로 보인다.
  pensionContribution: b?.pensionContribution != null && b.pensionContribution !== '' ? String(Math.round(Number(b.pensionContribution))) : '',
  stockOptions: b?.stockOptions ?? '',
  otherBenefits: Array.isArray(b?.otherBenefits) ? b.otherBenefits.map((o) => ({ name: o.name ?? '', value: o.value ?? '' })) : [],
});

const keepTouchedBenefits = (draft, was, loaded) => (!draft || !was ? loaded
  : Object.fromEntries(Object.keys(loaded).map((k) => [k, JSON.stringify(draft[k]) === JSON.stringify(was[k]) ? loaded[k] : draft[k]])));

/** 저장 본문 — 비운 칸은 null, 이름 없는 기타 줄은 뺀다. */
const benefitBodyOf = (d) => ({
  healthInsuranceProvider: d.healthInsuranceProvider.trim() || null,
  planType: d.planType.trim() || null,
  pensionContribution: String(d.pensionContribution).replace(/,/g, '').trim() || null,
  stockOptions: d.stockOptions.trim() || null,
  otherBenefits: d.otherBenefits
    .map((o) => ({ name: o.name.trim(), value: o.value.trim() }))
    .filter((o) => o.name)
    .map((o) => (o.value ? o : { name: o.name })),
});

/**
 * `onDraftChange` 를 주면(pivit-work PW-2797) [복리후생 저장] 버튼 없이, 고친 내용을
 * `{ body, invalid }`(안 고쳤으면 null)로 부모에게 알리기만 한다 — 보내기는 페이지 [저장] 때.
 */
function HrBenefitsSection({ memberId, labels, onLoad, onSave, onDraftChange, saved, cacheScope }) {
  const L = labels || {};
  // 읽기로 붙을 때는 방금 불러온(저장한) 값으로 먼저 그린다(recentLoad · pivit-work PW-2924 7회차). 수정 칸은 늘 새로 불러온 값에서
  const [draft, setDraft] = useState(() => {
    const hit = !onSave && !onDraftChange ? recentLoad(cacheScope, 'benefits', memberId) : null;
    return hit ? benefitDraftOf(hit) : null;
  });
  const [base, setBase] = useState(() => draft);
  const [loadError, setLoadError] = useState(false);
  const [state, setState] = useState('idle');
  const [failText, setFailText] = useState('');

  /* 지금 «저장된 값»과 다르게 손댄 칸은 새 응답이 와도 남긴다 (pivit-work PW-4385) */
  const baseNow = useRef(base);
  const touched = useRef(false);
  useEffect(() => {
    baseNow.current = base;
    touched.current = base !== null && JSON.stringify(draft) !== JSON.stringify(base);
  }, [base, draft]);
  useEffect(() => {
    let alive = true;
    Promise.resolve(onLoad(memberId))
      .then((b) => {
        rememberLoad(cacheScope, 'benefits', memberId, b);
        if (!alive) return;
        const d = benefitDraftOf(b);
        const was = baseNow.current;
        setDraft((p) => keepTouchedBenefits(p, was, d));
        setBase(d);
      })
      .catch(() => { if (alive && !touched.current) { setDraft(EMPTY_BENEFIT); setBase(EMPTY_BENEFIT); setLoadError(true); } });
    return () => { alive = false; };
  }, [memberId, onLoad]);
  /* 페이지 [저장하기]가 보낸 값 — 다시 붙이지 않고 그 값을 «저장된 값»으로 삼는다(pivit-work PW-2924 7회차) */
  const [seenSaved, setSeenSaved] = useState(saved);
  if (saved !== seenSaved) {
    setSeenSaved(saved);
    if (saved) {
      const next = benefitDraftOf(saved.value);
      setDraft(next);
      setBase(next);
    }
  }

  const d = draft ?? EMPTY_BENEFIT;
  const set = (key) => (v) => { setDraft((p) => ({ ...(p ?? EMPTY_BENEFIT), [key]: v })); setState('idle'); };
  const setOther = (i, key, v) => {
    setDraft((p) => ({ ...p, otherBenefits: p.otherBenefits.map((o, j) => (j === i ? { ...o, [key]: v } : o)) }));
    setState('idle');
  };
  const addOther = () => { setDraft((p) => ({ ...p, otherBenefits: [...p.otherBenefits, { name: '', value: '' }] })); setState('idle'); };
  const removeOther = (i) => { setDraft((p) => ({ ...p, otherBenefits: p.otherBenefits.filter((_, j) => j !== i) })); setState('idle'); };

  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(base);
  const pensionBad = d.pensionContribution !== '' && !isMoneyCellText(d.pensionContribution);

  /* 미뤄 보내기 — 고친 내용을 글자로 견줘 바뀔 때만 알린다(같은 값으로 부모를 거듭 깨우지 않게) */
  const reportJson = JSON.stringify(dirty ? { body: benefitBodyOf(d), invalid: pensionBad } : null);
  useEffect(() => {
    if (onDraftChange) onDraftChange(JSON.parse(reportJson));
  }, [onDraftChange, reportJson]);

  const save = () => {
    setState('saving');
    const body = benefitBodyOf(d);
    Promise.resolve(onSave(memberId, body))
      .then((saved) => {
        const next = benefitDraftOf(saved ?? body);
        setDraft(next);
        setBase(next);
        setState('saved');
      })
      // 앱이 이미 알린 실패(이용 정지 등)는 옆 글을 겹쳐 쓰지 않는다 — 고친 값은 남아 다시 누를 수 있다(PW-2907).
      .catch((e) => { const text = appFailureText(e, L.hrRecordSaveError || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'); setFailText(text); setState(text ? 'error' : 'idle'); });
  };

  const readOnly = !onSave;
  return (
    <HrSection title={L.hrBenefits || '복리후생'}>
      <div data-testid="hr-benefits">
        {draft === null ? (
          <LoadingState size="inline">{L.loading || '불러오는 중…'}</LoadingState>
        ) : loadError ? (
          <div style={{ fontSize: 12, color: '#DC2626', padding: '4px 0' }} role="alert">{L.hrBenefitsLoadError || '복리후생을 불러오지 못했습니다.'}</div>
        ) : readOnly ? (
          <>
            <HrPair k={L.hrHealthInsuranceProvider || '건강 보험 제공사'} v={d.healthInsuranceProvider} />
            <HrPair k={L.hrInsurancePlanType || '보험 플랜 유형'} v={d.planType} />
            <HrPair k={L.hrPensionContribution || '퇴직연금 기여금'} v={fmtKRW(d.pensionContribution)} />
            <HrPair k={L.hrStockOptions || '주식 옵션'} v={d.stockOptions} />
            <HrPair k={L.hrOtherBenefits || '기타 복리후생'} v={d.otherBenefits.map((o) => (o.value ? `${o.name}: ${o.value}` : o.name)).join(' · ')} />
          </>
        ) : (
          <HrAddCard
            error={state === 'error' ? failText : null}
            status={!onDraftChange && state === 'saved' ? <span className="adm-hr-add-saved" role="status">{L.hrIdentitySaved || '저장됐습니다'}</span> : null}
            actions={onDraftChange ? null : (
              <Button
                variant="primary"
                data-testid="hr-benefits-save"
                onClick={save}
                disabled={!dirty || pensionBad || state === 'saving'}
              >
                {state === 'saving' ? (L.hrIdentitySaving || '저장 중…') : (L.hrBenefitsSave || '복리후생 저장')}
              </Button>
            )}
          >
            <HrEditPair card k={L.hrHealthInsuranceProvider || '건강 보험 제공사'} value={d.healthInsuranceProvider} onChange={set('healthInsuranceProvider')} maxLength={100} />
            <HrEditPair card k={L.hrInsurancePlanType || '보험 플랜 유형'} value={d.planType} onChange={set('planType')} maxLength={100} />
            <HrEditPair card k={L.hrPensionContribution || '퇴직연금 기여금'} value={d.pensionContribution} onChange={set('pensionContribution')} maxLength={20} />
            {pensionBad && (
              <div className="adm-hr-add-pair" role="alert">
                <span className="adm-hr-pair-k" aria-hidden="true" />
                <span className="adm-hr-add-error"><AlertCircleGlyph size={14} />{L.hrPensionContributionInvalid || '금액은 소수점·단위 없는 정수로 적어 주세요.'}</span>
              </div>
            )}
            <HrEditPair card k={L.hrStockOptions || '주식 옵션'} value={d.stockOptions} onChange={set('stockOptions')} maxLength={100} />
            <div className="adm-hr-add-pair is-top">
              <span className="adm-hr-pair-k">{L.hrOtherBenefits || '기타 복리후생'}</span>
              <div className="adm-hr-add-stack">
                {d.otherBenefits.map((o, i) => (
                  <div key={i} className="adm-hr-add-inline" data-testid="hr-other-benefit-row">
                    <input className="admin-emp-input" value={o.name} onChange={(e) => setOther(i, 'name', e.target.value)} maxLength={100} placeholder={L.hrOtherBenefitName || '항목 (예: 식대)'} aria-label={L.hrOtherBenefitName || '항목'} />
                    <input className="admin-emp-input" value={o.value} onChange={(e) => setOther(i, 'value', e.target.value)} maxLength={200} placeholder={L.hrOtherBenefitValue || '내용 (예: 월 20만원)'} aria-label={L.hrOtherBenefitValue || '내용'} />
                    <Button variant="danger-ghost" size="sm" onClick={() => removeOther(i)}>{L.hrRecordDelete || '지우기'}</Button>
                  </div>
                ))}
                <Button variant="secondary" size="sm" onClick={addOther}>
                  <IconPlusSmall size={12} />
                  {L.hrOtherBenefitAdd || '항목 추가'}
                </Button>
              </div>
            </div>
          </HrAddCard>
        )}
      </div>
    </HrSection>
  );
}

// ── 연봉 이력 모달 ──────────────────────────────────────
/**
 * 보상 종류 (PW-920 재작업 · W69 · 코어 §2-1 `compensation_type` 13종 + 계약 기간).
 *
 * - 연봉 — 쌓아 가는 기록이라 **고치거나 지우지 않는다**(서버도 거절한다). 오늘까지 적용된
 *   가장 늦은 연봉 줄이 현재 연봉이다.
 * - 계약 기간 — 시작·종료일. 금액은 비워도 된다(기획서가 «기간»으로 지정한 칸이다). 13종 밖이지만
 *   PW-920 이 이 이력에 더한 값이라 남긴다.
 * - 그 밖 12종 — 보너스·수당·스톡옵션. 현재 연봉에 섞이지 않는다.
 */
const COMP_TYPES = [
  'salary', 'contract', 'incentive', 'stock', 'spot_bonus', 'peer_bonus', 'signon_bonus', 'sales_bonus',
  'retention_bonus', 'special_bonus', 'holiday_bonus', 'position_allowance', 'overtime_allowance', 'night_allowance',
];
const COMP_TYPE_DEFAULT_LABEL = {
  salary: '기본급·연봉', contract: '계약 기간', incentive: '인센티브', stock: '스톡옵션', spot_bonus: '스팟 보너스',
  peer_bonus: '피어 보너스', signon_bonus: '사인온 보너스', sales_bonus: '세일즈 보너스', retention_bonus: '리텐션 보너스',
  special_bonus: '특별 보너스', holiday_bonus: '명절 보너스', position_allowance: '직책 수당', overtime_allowance: '특근 수당',
  night_allowance: '야근 수당',
};
/** 종료일을 받는 «기간형» 보상 (admin-spec §3.2.4) — 그 밖은 다음 같은 종류 줄 직전까지 유효하다. */
const COMP_PERIOD_TYPES = new Set(['contract', 'signon_bonus', 'retention_bonus']);
/** 기간 안에 퇴사하면 돌려받는 보상 — 줄에 «반납 조건» 딱지. 정산 금액은 여기서 계산하지 않는다. */
const COMP_CLAWBACK_TYPES = new Set(['signon_bonus', 'retention_bonus']);
const emptyCompForm = (currency) => ({ compensationType: 'salary', effectiveDate: '', effectiveEndDate: '', amount: '', currency, reason: '' });
const fmtAmount = (v) => {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(String(v).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n).toLocaleString('ko-KR') : '';
};
/**
 * 연봉 한 줄 표시 — 금액 + 통화(pivit-work PW-2612 · admin-spec §3.2.2 ②). 원화는 `₩85,000,000`,
 * 그 밖 통화는 `85,000.50 USD`·`100,000 USD`(자리는 `fmtAmount` 그대로). 통화가 비면 회사 기본 통화, 금액이 없으면 빈 글(PW-3476).
 */
export const fmtSalaryWithCurrency = (v, currency, defaultCurrency = 'KRW') => {
  const amount = fmtAmount(v, currency || defaultCurrency);
  if (amount === '') return amount;
  const cur = currency || defaultCurrency;
  return cur === 'KRW' ? `₩${amount}` : `${amount} ${cur}`;
};
/**
 * 금액 칸 표시 — 숫자·점만 적힌 값이면 정수 자리에 천 단위 쉼표를 넣는다(`70000000` → `70,000,000`, `85000.5` → `85,000.5`).
 * 그 밖(쉼표를 이미 적었거나 글자가 섞임)은 적은 그대로 둔다 — `85000,50` 을 고쳐 보이면 틀린 값이 맞아 보인다(PW-1998).
 */
const groupThousands = (v) => {
  const raw = String(v ?? '');
  const m = /^(\d+)(\.\d*)?$/.exec(raw);
  if (!m) return raw;
  return m[1].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (m[2] ?? '');
};
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ── 보상 이력 모달 (연봉 · 계약 기간 · 보너스·수당 · 통화별 합계) ──────────────────────
/**
 * 보상은 원화 하나다(pivit-work PW-2624 · 커트 11-10) — 통화 고르기 칸과 통화 열이 없다. 새 줄은
 * `defaultCurrency`(안 주면 KRW)로 저장하고, 통화가 비어 있는 옛 줄도 이 통화로 센다.
 */
/**
 * 구성원 상세 페이지(pivit-work PW-2797)용 선택 손잡이:
 * - `readOnly` — 고치기·지우기·추가 칸 없이 보기만 하고, «추가 · 삭제는 [수정]에서» 한 줄을 둔다.
 * - `pending` + `onPendingChange(next)` — 더하기·고치기·지우기를 보내지 않고 `{ adds, updates, deletes }` 버퍼에만 담는다
 *   (보이는 표 = 불러온 줄 + 버퍼). 보내기는 `flushSalaryPending`. 표가 바뀌면 오늘의 현재 연봉을 `onSalarySynced` 로 알린다.
 * - `confirmDiscard()` → Promise<boolean> — 아래 칸에 적던 줄이 있는 채로 닫으면 먼저 부른다. 안 주면 바로 닫힌다.
 *
 * 불러오기에 실패하면 «없음» 대신 실패 줄과 [다시 시도]를 그리고, 그동안 추가 칸을 걷는다 — 있는 줄을 모르고 또 넣지 않게.
 */
export function SalaryHistoryModal({ row, labels, onLoad, onAdd, onUpdate, onDelete, onClose, onSalarySynced, confirmDelete, defaultCurrency = 'KRW', readOnly = false, pending, onPendingChange, confirmDiscard }) {
  const L = labels || {};
  const deferred = typeof onPendingChange === 'function';
  const EMPTY_COMP_FORM = emptyCompForm(defaultCurrency);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadTry, setLoadTry] = useState(0);
  const [editBase, setEditBase] = useState(null);
  const [form, setForm] = useState(EMPTY_COMP_FORM);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [addError, setAddError] = useState('');
  const [amountGrouped, setAmountGrouped] = useState(false);
  // Tab 으로 들어오면 브라우저가 칸 글을 통째로 고른다. 쉼표를 걷어 값이 바뀌면 그 고름이 풀려
  // 새로 친 숫자가 옛 값 뒤에 붙는다(70,000,000 → 5 → «700000005»). 다 골라 있던 칸이면 바뀐 값을 다시 고른다.
  const amountRef = useRef(null);
  const reselectAmount = useRef(false);
  useLayoutEffect(() => {
    if (!amountGrouped && reselectAmount.current) {
      reselectAmount.current = false;
      if (amountRef.current && document.activeElement === amountRef.current) amountRef.current.select();
    }
  }, [amountGrouped]);

  useEffect(() => {
    // loading 초기값이 true — 모달은 열 때마다 새로 마운트되므로 여기서 다시
    // 동기 setState 하지 않는다(effect 내 synchronous setState 회피).
    let alive = true;
    Promise.resolve(onLoad?.(row.id))
      .then((h) => {
        if (alive) setHistory(Array.isArray(h) ? h : []);
      })
      .catch(() => {
        if (alive) setLoadFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [row.id, onLoad, loadTry]);
  const retryLoad = () => {
    setLoadFailed(false);
    setLoading(true);
    setLoadTry((n) => n + 1);
  };

  const formBase = (editingId && editBase) || EMPTY_COMP_FORM;
  const typing = ['effectiveDate', 'effectiveEndDate', 'amount', 'reason'].some((k) => (form[k] ?? '') !== (formBase[k] ?? ''));
  const askingClose = useRef(false);
  async function close() {
    if (askingClose.current) return;
    if (typing && confirmDiscard) {
      askingClose.current = true;
      const ok = await confirmDiscard();
      askingClose.current = false;
      if (!ok) return;
    }
    onClose();
  }

  // ESC 로 닫기는 공용 창 틀(ModalShell)이 한다 — 날짜 칸의 Esc 는 달력만 닫는다.

  const typeOf = (h) => h.compensationType || 'salary';
  const typeLabel = (t) => (L.compTypeLabels && L.compTypeLabels[t]) || COMP_TYPE_DEFAULT_LABEL[t] || t;
  const shown = deferred ? mergePending(history, pending) : history;
  const sorted = [...shown].sort((a, b) => String(a.effectiveDate).localeCompare(String(b.effectiveDate)));
  // 「현재」는 연봉 줄에만 붙는다 — 수당·계약이 뒤에 쌓여도 현재 연봉은 연봉 줄이다.
  // 그리고 **오늘까지 적용된** 줄에만 붙는다 (W69) — 다음 달 인상분을 미리 넣어도 오늘의
  // 현재 연봉은 그대로다(서버의 현재 연봉 계산과 같다 · W51).
  const today = localToday();
  const salaryRows = sorted.filter((h) => typeOf(h) === 'salary' && String(h.effectiveDate) <= today);
  const currentSalary = salaryRows[salaryRows.length - 1];
  const isContract = form.compensationType === 'contract';
  const isPeriod = COMP_PERIOD_TYPES.has(form.compensationType);
  const endBeforeStart = isPeriod && form.effectiveEndDate && form.effectiveDate && form.effectiveEndDate < form.effectiveDate;
  const amountInvalid = form.amount.trim() !== '' && !isMoneyCellText(form.amount);
  const canSubmit = form.effectiveDate && (form.amount.trim() || isContract) && !amountInvalid && !endBeforeStart && !busy;
  const currencyOf = (h) => h.currency || defaultCurrency;
  // 통화가 섞이면 합산하지 않는다 — 통화마다 한 줄 (admin-spec §3.2.4 · 환산 환율을 저장하지 않는다).
  const totals = [];
  for (const h of sorted) {
    const n = Number(String(h.amount ?? '').replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(n) || n <= 0) continue;
    const c = currencyOf(h);
    const t = totals.find((x) => x.currency === c);
    if (t) t.sum += n;
    else totals.push({ currency: c, sum: n });
  }
  // 안 보낸 줄은 연봉이어도 고치고 뺄 수 있다 — 아직 서버에 쌓이지 않았다(PW-2797)
  const canEditRow = (h) => !readOnly && (h.__pending || (typeOf(h) !== 'salary' && h.id));

  /* 미뤄 보내기 — 표가 바뀌어 오늘의 현재 연봉이 달라지면 부모(페이지 초안)에 알린다. 처음 불러온 값은 기준으로만 둔다. */
  const syncKey = loading || loadFailed || !deferred ? null : JSON.stringify([currentSalary?.amount ?? null, currentSalary?.currency ?? null]);
  const syncedRef = useRef(null);
  useEffect(() => {
    if (syncKey == null) return;
    if (syncedRef.current == null) { syncedRef.current = syncKey; return; }
    if (syncedRef.current === syncKey) return;
    syncedRef.current = syncKey;
    const [amount, currency] = JSON.parse(syncKey);
    onSalarySynced?.(amount, currency);
  }, [syncKey, onSalarySynced]);

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setAddError('');
    const body = {
      compensationType: form.compensationType,
      effectiveDate: form.effectiveDate,
      ...(isPeriod && form.effectiveEndDate ? { effectiveEndDate: form.effectiveEndDate } : {}),
      ...(form.amount ? { amount: form.amount } : {}),
      currency: form.currency || defaultCurrency,
      ...(form.reason ? { reason: form.reason } : {}),
    };
    if (deferred) {
      onPendingChange(pendingSave(pending, editingId, body));
      setForm(EMPTY_COMP_FORM);
      setEditingId(null);
      setBusy(false);
      return;
    }
    try {
      const res = editingId ? await onUpdate(row.id, editingId, body) : await onAdd(row.id, body);
      if (res?.history) setHistory(res.history);
      else if (!editingId) setHistory((prev) => [...prev, { ...body }]);
      if (res && 'salary' in res) onSalarySynced?.(res.salary, res.salaryCurrency ?? null);
      setForm(EMPTY_COMP_FORM);
      setEditingId(null);
    } catch (e) {
      // 저장 실패를 삼키면 "눌렀는데 아무 일도 안 난다"가 된다. 전역 에러 화면으로
      // 튕기지 않고(입력이 날아간다) 폼 안에서 알린다 — 입력값은 그대로 남긴다.
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      setAddError(appFailureText(e, L.salaryHistAddError || '보상 이력을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setBusy(false);
    }
  }

  async function remove(h) {
    // 지우기 전에 묻는다 (PW-942) — 보상 기록은 되돌릴 길이 없다.
    if (!h.__pending && confirmDelete && !(await confirmDelete({ kind: 'salary', label: typeLabel(typeOf(h)), ...(deferred ? { deferred: true } : {}) }))) return;
    if (deferred) {
      onPendingChange(pendingDelete(pending, h.id));
      if (editingId === h.id) { setEditingId(null); setForm(EMPTY_COMP_FORM); }
      return;
    }
    setBusy(true);
    setAddError('');
    try {
      const res = await onDelete(row.id, h.id);
      if (res?.history) setHistory(res.history);
      else setHistory((prev) => prev.filter((x) => x.id !== h.id));
      if (res && 'salary' in res) onSalarySynced?.(res.salary, res.salaryCurrency ?? null);
      if (editingId === h.id) { setEditingId(null); setForm(EMPTY_COMP_FORM); }
    } catch (e) {
      setAddError(appFailureText(e, L.salaryHistAddError || '보상 이력을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setBusy(false);
    }
  }

  function startEdit(h) {
    setEditingId(h.id);
    setAmountGrouped(true);
    setAddError('');
    const next = {
      compensationType: typeOf(h),
      effectiveDate: h.effectiveDate ?? '',
      effectiveEndDate: h.effectiveEndDate ?? '',
      amount: h.amount != null ? String(Math.round(Number(h.amount))) : '',
      currency: currencyOf(h),
      reason: h.reason ?? '',
    };
    setEditBase(next);
    setForm(next);
  }

  const withActions = !readOnly && Boolean(deferred || onUpdate || onDelete);
  const canAdd = !readOnly && !loadFailed && Boolean(deferred || onAdd);
  // 금액 칸은 칸을 떠난 뒤 천 단위 쉼표로 보인다 — 적는 동안은 적은 그대로라 커서가 튀지 않는다.
  // 값(form.amount)은 적은 그대로 두므로 보내는 값·판정은 바뀌지 않는다 (pivit-work PW-2693).
  const amountShown = amountGrouped ? groupThousands(form.amount) : form.amount;
  const cancelEdit = () => { setEditingId(null); setForm(EMPTY_COMP_FORM); };
  const submitButton = (
    <Button variant="primary" data-testid="comp-submit" onClick={submit} disabled={!canSubmit}>
      {editingId ? (L.hrRecordSave || '저장') : (L.salaryHistAddBtn || '추가')}
    </Button>
  );

  return (
    // 껍데기는 공용 창 틀(ModalShell · PW-836). 읽기 + 추가 줄 창이라 아래 버튼 줄이 없다.
    // 머리·폭은 이 창 전용 클래스(admin-emp-sal-shell)만 바꾼다 — 공용 틀은 그대로 (pivit-work PW-2693 · 커트 시안).
    <ModalShell
      title={`${row.name || (L.newEmployee || '신규 직원')} · ${L.salaryHistoryTitle || '보상 이력'}`}
      description={
        <>
          {L.salaryHistoryDesc || '적용일 기준 누적 이력 · 최신 연봉 이력이 현재 연봉으로 반영'}
          {/* 자물쇠는 이모지가 아니라 인라인 SVG — 색은 감싸는 span 의 color 를 따른다. */}
          <span className="admin-emp-sal-mask">
            <IconLock size={11} />
            {L.salaryHistoryMask || '권한별 마스킹'}
          </span>
        </>
      }
      titleId="salary-history-title"
      closeLabel={L.close || '닫기'}
      onClose={() => void close()}
      zIndex={1000}
      className="adm-shell admin-emp-sal-shell"
      bodyClassName="adm-shell-body admin-emp-sal-body"
      testId="salary-history-modal"
      footer={null}
    >
      {/* 가장 민감한 등급(T3)이라 위에 고정 안내 (admin-spec §3.2.4). 자물쇠는 인라인 SVG. */}
      <div className="admin-emp-sal-hronly" data-testid="salary-history-hr-only">
        <IconLock size={12} />
        {L.salaryHistoryHrOnly || 'HR 전용: 본인·HR(어드민)만 열람'}
      </div>
      {loading ? (
        <div className="admin-emp-sal-status">{L.loading || '불러오는 중…'}</div>
      ) : loadFailed ? (
        <div className="admin-emp-sal-status" role="alert" data-testid="salary-history-load-failed">
          <div>{L.salaryHistoryLoadFailed || '보상 이력을 불러오지 못했습니다.'}</div>
          <Button variant="ghost" size="sm" onClick={retryLoad} data-testid="salary-history-retry">{L.salaryHistoryRetry || '다시 시도'}</Button>
        </div>
      ) : sorted.length === 0 ? (
        <div className="admin-emp-sal-status is-empty">{readOnly ? L.salaryHistoryEmptyReadOnly || '등록된 보상 이력이 없습니다.' : L.salaryHistoryEmpty || '등록된 보상 이력이 없습니다. 아래에서 추가하세요. (보상은 비필수 항목입니다)'}</div>
      ) : (
        <RosterTable
          framed
          tableClassName="admin-emp-sal-table"
          rows={sorted}
          rowKey={(h, i) => h.id ?? i}
          columns={[
            {
              key: 'type',
              header: L.salaryHistType || '종류',
              // 「초과근무 수당」이 좁은 칸에서 한 글자씩 꺾이지 않게 이름은 한 줄로 묶는다. «반납 조건» 딱지만 아래로 내려갈 수 있다.
              cellProps: { className: 'is-kind' },
              render: (h) => (
                <>
                  <span className="admin-emp-sal-kind-name">{typeLabel(typeOf(h))}</span>
                  {COMP_CLAWBACK_TYPES.has(typeOf(h)) && (
                    <span className="admin-emp-sal-clawback" data-testid="comp-clawback-badge">{L.salaryHistClawback || '반납 조건'}</span>
                  )}
                </>
              ),
            },
            {
              key: 'date',
              header: L.salaryHistEffDate || '적용일',
              // 기간은 「~」 뒤에서 줄을 넘길 수 있게 둔다 (PW-942). 한 줄로 묶으면 계약 기간
              // 한 칸이 표 폭을 다 먹어 사유 칸이 한 글자씩 꺾이고 「지우기」가 창 밖으로 밀린다.
              cellProps: { className: 'is-range' },
              render: (h) => (
                <>
                  {h.effectiveEndDate ? (
                    <>
                      <span className="admin-emp-sal-day">{h.effectiveDate} {rangeMark()}</span>{' '}
                      <span className="admin-emp-sal-day">{h.effectiveEndDate}</span>
                    </>
                  ) : (
                    <span className="admin-emp-sal-day">
                      {h.effectiveDate}
                      {/* «현재»는 날짜 바로 옆 — 날짜와 함께 한 줄로 묶어 아래로 떨어지지 않게 (pivit-work PW-2693). */}
                      {h === currentSalary && <span className="admin-emp-sal-current">{L.salaryHistCurrent || '현재'}</span>}
                    </span>
                  )}
                </>
              ),
            },
            {
              key: 'amount',
              header: L.salaryHistAmount || '금액',
              align: 'right',
              cellProps: { className: 'is-amount' },
              // 보상은 원화 하나라 통화 열이 없다(pivit-work PW-2624) — 금액에 ₩ 를 붙여 원화임을 보인다.
              render: (h) => fmtSalaryWithCurrency(h.amount, currencyOf(h)),
            },
            {
              key: 'reason',
              header: L.salaryHistReason || '사유',
              cellProps: { className: 'is-reason' },
              headerProps: { className: 'is-reason' },
              render: (h) => h.reason || '',
            },
            ...(withActions
              ? [{
                  key: 'actions',
                  header: '',
                  align: 'right',
                  cellProps: { className: 'is-actions' },
                  render: (h) =>
                    canEditRow(h) ? (
                      <span className="admin-emp-sal-row-actions">
                        {(deferred || onUpdate) && (
                          <Button variant="ghost" size="sm" data-testid="comp-row-edit" onClick={() => startEdit(h)} disabled={busy}>
                            {L.hrRecordEdit || '고치기'}
                          </Button>
                        )}
                        {(deferred || onDelete) && (
                          <Button variant="ghost" size="sm" data-testid="comp-row-delete" onClick={() => remove(h)} disabled={busy}>
                            {L.hrRecordDelete || '지우기'}
                          </Button>
                        )}
                      </span>
                    ) : null,
                }]
              : []),
          ]}
        />
      )}
      {!loading && !loadFailed && totals.length > 0 && (
        <div className="admin-emp-sal-totals" data-testid="comp-totals">
          {totals.map((t) => (
            <div key={t.currency} className="admin-emp-sal-total">
              {/* 원화 하나라 통화 이름을 붙이지 않고 줄과 같은 «₩» 표기로 적는다(pivit-work PW-2624 2회차). */}
              <span>{L.salaryHistTotal || '합계'}</span>
              <span className="admin-emp-sal-total-amount">{fmtSalaryWithCurrency(t.sum, t.currency)}</span>
            </div>
          ))}
        </div>
      )}

      {/* 고칠 길이 없는 사람(추가 · 고치기 · 지우기를 안 넘김 — pivit-work PW-3583 대표 보기)에게는 «[수정]에서» 안내를 세우지 않는다 */}
      {readOnly && Boolean(deferred || onAdd || onUpdate || onDelete) && (
        <div className="admin-emp-sal-note" data-testid="salary-history-readonly-hint">
          {L.recordsEditHint || '추가 · 삭제는 [수정]에서 할 수 있어요'}
        </div>
      )}
      {canAdd && (
        <section className="admin-emp-sal-add" aria-labelledby="sal-hist-add-title">
          <h3 className="admin-emp-sal-add-title" id="sal-hist-add-title">
            {editingId ? (L.salaryHistEditTitle || '보상 이력 고치기') : (L.salaryHistAdd || '보상 이력 추가')}
          </h3>
          {/* 기간형(계약·사인온·리텐션)은 «종류 | 시작일 | 종료일 // 금액 | 통화» 두 줄, 그 밖은 네 칸 한 줄 (커트 시안). */}
          <div className={`admin-emp-sal-add-row${isPeriod ? ' is-period' : ''}`}>
            <div className="admin-emp-field">
              <label className="admin-emp-field-label" htmlFor="sal-hist-type">{L.salaryHistType || '종류'}</label>
              {/* 고치는 중에는 종류를 못 바꾼다 — 서버도 종류는 그대로 둔다. */}
              <Select
                id="sal-hist-type"
                className="admin-emp-input"
                value={form.compensationType}
                disabled={Boolean(editingId)}
                onChange={(e) => setForm((f) => ({ ...f, compensationType: e.target.value, effectiveEndDate: '' }))}
              >
                {COMP_TYPES.map((t) => (
                  <option key={t} value={t}>{typeLabel(t)}</option>
                ))}
              </Select>
            </div>
            <div className="admin-emp-field">
              <label className="admin-emp-field-label" htmlFor="sal-hist-date">
                {isPeriod ? (L.salaryHistStartDate || '시작일') : (L.salaryHistEffDate || '적용일')}
              </label>
              {/* 기본 날짜 칸은 영어 브라우저에서 09/29/2026 으로 보인다 (PW-793) — 공용 날짜 칸. */}
              <DateInput
                id="sal-hist-date"
                className="admin-emp-input"
                value={form.effectiveDate}
                onChange={(v) => setForm((f) => ({ ...f, effectiveDate: v }))}
              />
            </div>
            {isPeriod && (
              <div className="admin-emp-field">
                <label className="admin-emp-field-label" htmlFor="sal-hist-end">{L.salaryHistEndDate || '종료일'}</label>
                <DateInput
                  id="sal-hist-end"
                  className="admin-emp-input"
                  value={form.effectiveEndDate}
                  onChange={(v) => setForm((f) => ({ ...f, effectiveEndDate: v }))}
                />
              </div>
            )}
            <div className="admin-emp-field is-amount">
              <label className="admin-emp-field-label" htmlFor="sal-hist-amount">
                {isContract ? (L.salaryHistAmountOptional || '금액(선택)') : (L.salaryHistAmount || '금액')}
              </label>
              <input
                id="sal-hist-amount"
                className="admin-emp-input admin-emp-sal-amount"
                type="text"
                inputMode="numeric"
                placeholder={L.salaryHistAmountPh || '금액'}
                value={amountShown}
                aria-invalid={amountInvalid || undefined}
                ref={amountRef}
                onFocus={(e) => {
                  const el = e.currentTarget;
                  reselectAmount.current = el.value.length > 0 && el.selectionStart === 0 && el.selectionEnd === el.value.length;
                  setAmountGrouped(false);
                }}
                onBlur={() => setAmountGrouped(true)}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
            </div>
          </div>
          {/* 사유 칸과 버튼은 한 줄 — 버튼 바닥을 칸 바닥에 맞춘다 (커트 시안). 통화 칸은 PW-2624 에서 걷었다. */}
          <div className="admin-emp-sal-reason-row">
            <div className="admin-emp-field is-reason">
              <label className="admin-emp-field-label" htmlFor="sal-hist-reason">{L.salaryHistReason || '사유'}</label>
              <input
                id="sal-hist-reason"
                className="admin-emp-input"
                type="text"
                placeholder={L.salaryHistReasonPh || '사유 (예: 연봉 조정/승진)'}
                value={form.reason}
                onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
              />
            </div>
            {editingId && (
              <Button variant="secondary" onClick={cancelEdit} disabled={busy}>
                {L.hrRecordCancel || '취소'}
              </Button>
            )}
            {submitButton}
          </div>
          {amountInvalid && (
            <div className="admin-emp-sal-error" role="alert"><AlertCircleGlyph size={14} />{L.salaryHistAmountInvalid || '금액은 소수점·단위 없는 정수로 적어 주세요.'}</div>
          )}
          {endBeforeStart && (
            <div className="admin-emp-sal-error" role="alert"><AlertCircleGlyph size={14} />{L.salaryHistEndBeforeStart || '종료일이 시작일보다 앞설 수 없습니다.'}</div>
          )}
          {addError && (
            <div className="admin-emp-sal-error" role="alert">
              <AlertCircleGlyph size={14} />
              {addError}
            </div>
          )}
          <div className="admin-emp-sal-note">{L.salaryHistNote || '적용일은 발령/조정 효력 시작일입니다. 요청일과 다를 수 있습니다(effective-date 기준). 연봉 이력은 고치거나 지울 수 없어 새 이력으로 추가합니다.'}</div>
        </section>
      )}
    </ModalShell>
  );
}
