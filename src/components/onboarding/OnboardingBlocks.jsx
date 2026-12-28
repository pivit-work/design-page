import { Children, useId, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useOnbLoginLook } from './onboardingLook.js';
import { OnbTextButton } from './OnboardingControls.jsx';
import { SignupFootRow, SignupNotice, SignupSummary } from '../login/SignupPieces.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import stripListMarker from '../shared/stripListMarker.js';
/**
 * 온보딩 단계 화면을 이루는 덩어리 — 시안 `8. onboarding/onboarding-app.jsx` 의 단계 제목,
 * 안내 상자, 승인 대기 배지, RequestSummary, 워크스페이스 주소 줄, CSV 올리는 곳,
 * 연동 카드, 선호 설정 SectionDivider, 완료 화면. 스타일은 `onboarding.css`(onb-*).
 *
 * 시안에 없는 자리(초대 한 줄·Slack 구성원 목록·일괄 지정 상자)는 새 시각을 만들지 않고
 * 시안의 테두리·간격·글씨 규격을 그대로 조립했다.
 */

const cx = (...parts) => parts.filter(Boolean).join(' ');
const GAPS = [2, 4, 6, 8, 10, 12, 16, 20, 24];
const SPACES = [4, 8, 12, 16, 20, 24, 28];
const gapClass = (gap) => (GAPS.includes(gap) ? `onb-gap-${gap}` : undefined);
const mtClass = (v) => (SPACES.includes(v) ? `onb-mt-${v}` : undefined);
const mbClass = (v) => ([8, 12, 16, 20, 24].includes(v) ? `onb-mb-${v}` : undefined);

/**
 * 단계 제목 — 아이콘·배지(선택) · 제목(h1 26/800) · 설명(14 · 회색).
 *
 * Props:
 *   title · description
 *   icon       아이콘 노드(SVG). iconTone 으로 색: brand|success|warning|error|muted
 *   badge      제목 위 배지 노드(OnbBadge)
 *   align      'left' | 'center'
 *   size       'lg' | 'md'(시안 승인 결과) — 둘 다 30px, 디자이너 창 제목 크기 (PW-1885)
 *   spacing    'normal' | 'tight' — 둘 다 아래 24 (PW-1885)
 */
export function OnbStepHeader(props) {
  const look = useOnbLoginLook();
  return look ? <LoginLookStepHeader look={look} {...props} /> : <StepHeaderInline {...props} />;
}

function StepHeaderInline({
  title,
  description,
  icon,
  iconTone = 'brand',
  badge,
  align = 'left',
  size = 'lg',
  spacing = 'normal',
  testId,
}) {
  return (
    <div
      className={cx('onb-head', align === 'center' && 'is-center', spacing === 'tight' && 'is-tight')}
      data-testid={testId}
    >
      {icon && <div className={cx('onb-head-icon', `onb-tone-${iconTone}`)}>{icon}</div>}
      {badge && <div className="onb-head-badge">{badge}</div>}
      <h1 className={cx('onb-title', size === 'md' && 'is-md')}>{title}</h1>
      {description && <p className="onb-desc">{description}</p>}
    </div>
  );
}

/**
 * 디자이너 로그인 틀 안(pivit-work PW-1815) — 제목·설명은 틀의 제목 묶음(카드 위)으로 옮겨 그리고, 아이콘·배지만 카드 안에 둔다.
 * 아이콘은 디자이너 완료 화면의 가운데 정렬(.login-center), 배지는 승인 대기 화면의 딱지 줄(.login-status-row) 자리를 따른다.
 * 한 화면의 두 번째 머리는 제목 묶음을 차지하지 못해 카드 안에 예전 모양 그대로 선다.
 */
function LoginLookStepHeader({ look, title, description, icon, iconTone = 'brand', badge, testId }) {
  const id = useId();
  const withSubtitle = !!description;
  const { claimHeading } = look;
  useLayoutEffect(() => claimHeading(id, withSubtitle) ?? undefined, [claimHeading, id, withSubtitle]);
  // 아직 아무도 안 잡았으면 한 번 비워 둔다(곧 잡는다). 다른 머리가 잡았으면 카드 안에 선다.
  const placement = look.ownerId === id ? 'slot' : look.ownerId ? 'inline' : 'pending';

  if (placement === 'inline') {
    // 한 화면의 두 번째 머리(초대의 Slack 칸 안내) — 카드 안 소제목이라 디자이너 칸 이름표·안내 글씨(.login-label·.login-hint)로,
    // 아이콘은 가운데(.login-center). 예전 30px 단계 제목을 카드 안에 두지 않는다.
    return (
      <div className="login-field" data-testid={testId}>
        {icon && (
          <div className="login-center">
            <div className={cx('onb-head-icon', `onb-tone-${iconTone}`)}>{icon}</div>
          </div>
        )}
        <h2 className="login-label">{title}</h2>
        {description && <p className="login-hint">{description}</p>}
      </div>
    );
  }
  if (placement === 'pending') return null;
  return (
    <>
      {look.titleEl && createPortal(title, look.titleEl)}
      {withSubtitle && look.subtitleEl && createPortal(description, look.subtitleEl)}
      {/* 딱지가 있으면 디자이너 승인 대기 화면처럼 왼쪽 딱지 줄만(아이콘 없음), 아니면 아이콘을 가운데에 */}
      {badge ? (
        <div className="login-status-row" data-testid={testId}>{badge}</div>
      ) : icon ? (
        <div className="login-center" data-testid={testId}>
          <div className={cx('onb-head-icon', `onb-tone-${iconTone}`)}>{icon}</div>
        </div>
      ) : testId ? (
        <span data-testid={testId} hidden />
      ) : null}
    </>
  );
}

/**
 * 화면 아래 안내 줄 — 「이미 계정이 있으신가요? 로그인하기」.
 * 디자이너 로그인 틀 안이면 디자이너처럼 화면 아래(.login-foot)로 옮겨 그리고(SignupFootRow, pivit-work PW-1815),
 * 틀 밖이면 카드 아래 가운데 한 줄로 선다.
 * Props: text · actionLabel · onAction · href(주면 글자가 링크) · testId
 */
export function OnbStepFoot({ text, actionLabel, onAction, href, testId }) {
  const look = useOnbLoginLook();
  if (look) {
    if (!look.footEl) return null;
    const row = href ? (
      <p className="login-foot-row" data-testid={testId}>
        {text && <span className="login-foot-text">{text}</span>}
        <a className="login-link" href={href}>{actionLabel}</a>
      </p>
    ) : (
      <SignupFootRow text={text} actionLabel={actionLabel} onAction={onAction} testId={testId} />
    );
    return createPortal(row, look.footEl);
  }
  return (
    <OnbText size={13} tone="sub" align="center" mt={24} testId={testId}>
      {text}{' '}
      <OnbTextButton href={href} onClick={onAction}>{actionLabel}</OnbTextButton>
    </OnbText>
  );
}

/**
 * 쌓기 — 세로(기본)/가로로 늘어놓는 틀.
 *
 * Props: direction('column'|'row') · gap(2·4·6·8·10·12·16·20·24) · align('center'|'start')
 *        justify('center'|'between') · wrap · fill(자식이 폭을 나눠 갖는다) · grow
 *        mt·mb(위·아래 여백) · as · role · testId
 */
export function OnbStack({
  direction = 'column',
  gap = 16,
  align,
  justify,
  wrap = false,
  fill = false,
  grow = false,
  mt,
  mb,
  as: Tag = 'div',
  role,
  testId,
  children,
}) {
  return (
    <Tag
      className={cx(
        'onb-stack',
        direction === 'row' && 'is-row',
        wrap && 'is-wrap',
        align === 'center' && 'is-center',
        align === 'start' && 'is-start',
        justify === 'center' && 'is-justify-center',
        justify === 'between' && 'is-between',
        fill && 'is-fill',
        grow && 'is-grow',
        gapClass(gap),
        mtClass(mt),
        mbClass(mb),
      )}
      role={role}
      data-testid={testId}
    >
      {children}
    </Tag>
  );
}

/**
 * 글씨 한 줄/한 문단.
 *
 * Props: size(10·11·12·13·14·15) · tone(strong|sub|muted|brand|success|warning|error)
 *        weight(500·600·700) · align('center') · mono · inline(아이콘과 한 줄로) · mt·mb
 *        as('p'|'span'|'div') · role · testId
 */
export function OnbText({
  size = 13,
  tone = 'sub',
  weight,
  align,
  mono = false,
  inline = false,
  mt,
  mb,
  as: Tag = 'p',
  role,
  testId,
  title,
  children,
}) {
  return (
    <Tag
      className={cx(
        'onb-text',
        `onb-size-${size}`,
        `onb-tone-${tone}`,
        weight && `onb-weight-${weight}`,
        align === 'center' && 'is-center',
        mono && 'is-mono',
        inline && 'is-flex',
        mtClass(mt),
        mbClass(mb),
      )}
      role={role}
      data-testid={testId}
      title={title}
    >
      {children}
    </Tag>
  );
}

/**
 * 안내 상자.
 *
 * Props:
 *   tone   info(파랑) | error | warning | success | neutral(흰 바탕) | subtle(회색 바탕)
 *   title  작은 굵은 머리글(시안 「거절 사유」「확인 중에는」) — 있으면 본문은 진한 글씨
 *   hero   큰 상자(시안 인증 대기 카드)
 *   align  'center'
 *   infoBox 로그인 틀 안에서도 tone info 를 회색이 아니라 파란 정보 상자로(신청서 회원가입·선별 초대 안내 — pivit-work PW-3963)
 *   role · testId
 */
export function OnbNotice({ tone = 'info', title, hero = false, align, infoBox = false, role, testId, children }) {
  const look = useOnbLoginLook();
  // 디자이너 로그인 틀 안 — 알림·중립 안내는 디자이너 회색 안내 상자(SignupNotice)로. 오류·경고·성공은 디자이너 회원가입에
  // 같은 뜻의 상자가 없어 예전 색 상자 그대로 둔다 (PW-1815). infoBox 를 준 info 만 같은 상자의 파란 갈래 (PW-3963).
  if (look && (tone === 'info' || tone === 'neutral' || tone === 'subtle') && !hero) {
    return (
      <SignupNotice tone={infoBox && tone === 'info' ? 'info' : undefined} title={title} role={role} testId={testId}>
        {children}
      </SignupNotice>
    );
  }
  return (
    <div
      className={cx(
        'onb-notice',
        `onb-notice-${tone}`,
        title && 'has-title',
        hero && 'onb-notice-hero',
        align === 'center' && 'is-center',
      )}
      role={role}
      data-testid={testId}
    >
      {title && <p className="onb-notice-title">{title}</p>}
      <div className="onb-notice-body">{children}</div>
    </div>
  );
}

/** 상태 배지 (시안 승인 대기 「신청됨/검토중」). tone: 'warning' | 'brand' */
export function OnbBadge({ tone = 'brand', icon, children, testId }) {
  const look = useOnbLoginLook();
  // 디자이너 로그인 틀 안 — 디자이너 승인 대기 딱지(StatusBadge tone «progress», 아이콘 없음) (PW-1815)
  if (look) {
    return (
      <StatusBadge tone="progress" data-testid={testId}>
        {children}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge className={cx('onb-badge', `onb-badge-${tone}`)} data-testid={testId}>
      {icon}
      {children}
    </StatusBadge>
  );
}

/**
 * 요청 요약 표 (시안 RequestSummary). rows: [{ label, value }] — 빈 값은 호출부가 거른다.
 *
 * `stacked` — 값이 긴 문장일 때(동의 [보기]) 같은 표 틀에서 이름표 위·내용 아래로 쌓고, 내용은
 * 보통 굵기·왼쪽 정렬로 둔다. 짧은 값용 오른쪽 정렬 굵은 글씨에 긴 문장이 붙던 자리 (PW-2190).
 */
export function OnbSummary({ rows = [], stacked = false, testId }) {
  const look = useOnbLoginLook();
  // 디자이너 로그인 틀 안 — 짧은 값 표는 디자이너 승인 대기 요약 표(SignupSummary)로 (PW-1815).
  if (look && !stacked) return <SignupSummary rows={rows} testId={testId} />;
  return (
    <div className={cx('onb-summary', stacked && 'is-stacked')} data-testid={testId}>
      {rows.map((r) => (
        <div key={r.label} className="onb-summary-row">
          <span>{r.label}</span>
          {stacked ? <p>{r.value}</p> : <b>{r.value}</b>}
        </div>
      ))}
    </div>
  );
}

/**
 * 이름표 + 긴 내용 묶음 (PW-2190) — 선호·성향 정보 동의 [보기]. 묶음 사이에 선을 그어
 * 베타 신청 동의 [보기](`OnbSummary stacked`)와 같은 쌓기 모양으로 둔다.
 * rows: [{ key?, label, value, strong }] — `strong` 은 문안 규정상 굵게 쓰는 칸(보유 기간).
 */
export function OnbDetailRows({ rows = [], testId }) {
  return (
    <div className="onb-box is-subtle onb-detail" data-testid={testId}>
      {rows.map((r) => (
        <div key={r.key ?? r.label} className="onb-detail-row">
          <OnbText size={12} tone="strong" weight={600}>{r.label}</OnbText>
          <OnbText size={12} tone={r.strong ? 'strong' : 'sub'} weight={r.strong ? 700 : undefined}>
            {r.value}
          </OnbText>
        </div>
      ))}
    </div>
  );
}

/**
 * 한 상자를 선으로 가른 줄 (PW-4289) — 자식 하나가 한 줄. 선·간격은 `OnbDetailRows` 와 같다.
 */
export function OnbRowsBox({ children, testId }) {
  return (
    <div className="onb-box onb-detail" data-testid={testId}>
      {Children.map(children, (child) => child && <div className="onb-detail-row">{child}</div>)}
    </div>
  );
}

/**
 * 글머리 점 목록 (PW-2190) — 운영자가 줄마다 쓴 변경 사항처럼 «여러 줄 = 여러 항목» 인 글.
 * 글씨는 `OnbText` 와 같은 크기·색 단계를 받는다. items: string[] — 빈 줄·줄 앞 번호는 여기서 거른다.
 */
export function OnbBulletList({ items = [], size = 13, tone = 'sub', testId }) {
  // 줄 앞에 친 「-」「1.」은 점과 겹쳐 두 번 찍히므로 그릴 때 뗀다 (PW-2190)
  const lines = items.map(stripListMarker).filter((line) => line.trim());
  return (
    <ul className="onb-bullets" data-testid={testId}>
      {lines.map((item, i) => (
        <OnbText as="li" key={`${i}-${item}`} size={size} tone={tone}>
          {item}
        </OnbText>
      ))}
    </ul>
  );
}

/**
 * 주소 한 줄 + 복사 (시안 승인 완료의 워크스페이스 주소 줄).
 * Props: value · actionLabel · onAction · copied(글씨를 초록으로) · actionTestId
 */
export function OnbCopyLine({ value, actionLabel, onAction, copied = false, testId, actionTestId }) {
  return (
    <div className="onb-copy" data-testid={testId}>
      <span>{value}</span>
      <button
        type="button"
        className={cx('onb-btn', 'onb-btn-pill', copied && 'is-on')}
        onClick={onAction}
        data-testid={actionTestId}
      >
        {actionLabel}
      </button>
    </div>
  );
}

/**
 * 묶음 상자 — 일괄 지정 · 초대 한 줄 · 링크 표시 · CSV 한 줄.
 * Props: tone('surface'|'subtle'|'warning'|'error') · compact
 */
export function OnbBox({ tone = 'surface', compact = false, testId, children }) {
  return (
    <div
      className={cx('onb-box', tone !== 'surface' && `is-${tone}`, compact && 'is-compact')}
      data-testid={testId}
    >
      {children}
    </div>
  );
}

/** 두 칸 격자 — 상자 안의 직급·팀 고르기. full 인 자식은 OnbGridFull 로 감싼다. */
export function OnbTwoColumns({ tight = false, children, testId }) {
  return (
    <div className={cx('onb-box-grid', tight && 'is-tight')} data-testid={testId}>
      {children}
    </div>
  );
}

export function OnbGridFull({ children }) {
  return <div className="is-full">{children}</div>;
}

/** 탭 줄 — 탭 부품(Tabs)을 담아 아래 선을 긋는다. */
export function OnbTabsRow({ children }) {
  return <div className="onb-tabs-row">{children}</div>;
}

/**
 * 파일 올리는 곳 (시안 CSV 탭).
 *
 * Props: over(끌어다 놓는 중) · icon · title · description · fileName · fileNameTestId
 *        onClick · onDragOver · onDragLeave · onDrop · testId
 *        input  숨긴 file input 노드(호출부가 ref·onChange 를 건다)
 */
export function OnbDropzone({
  over = false,
  icon,
  title,
  description,
  fileName,
  fileNameTestId,
  input,
  testId,
  onClick,
  onDragOver,
  onDragLeave,
  onDrop,
}) {
  return (
    <div
      className={cx('onb-drop', over && 'is-over')}
      data-testid={testId}
      onClick={onClick}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {icon && <div className="onb-drop-icon">{icon}</div>}
      <div>
        <p className="onb-drop-title">{title}</p>
        {description && <p className="onb-drop-desc">{description}</p>}
      </div>
      {fileName && (
        <p className="onb-drop-file" data-testid={fileNameTestId}>
          {fileName}
        </p>
      )}
      {input}
    </div>
  );
}

/** 고르는 목록 틀 — 높이 240 에서 스크롤. */
export function OnbCheckList({ children, testId }) {
  return (
    <div className="onb-list" data-testid={testId}>
      {children}
    </div>
  );
}

/**
 * 고르는 목록 한 줄 — 체크 · (사진) · 이름(+작은 곁글씨) · 아랫줄 · 오른쪽 사유.
 * Props: checked · disabled · onChange(checked) · avatar · title · titleNote · subtitle · note · testId
 *
 * `avatar` — 사람 목록이면 체크와 이름 사이에 놓을 사진 노드(공용 `Avatar`). 없으면 예전 줄 그대로다
 * (pivit-work PW-3774 · 초대 Slack 구성원 «프로필 사진»).
 */
export function OnbCheckRow({ checked = false, disabled = false, onChange, avatar, title, titleNote, subtitle, note, testId }) {
  const id = useId();
  return (
    // 네모만 공용 `Checkbox`(제품색 16px · PW-1936). 줄(`testId` 가 붙는 자리)은 그대로 두고
    // 이름 쪽은 `htmlFor` 로 이어 눌러도 켜진다.
    <div className={cx('onb-check-row', disabled && 'is-disabled')} data-testid={testId}>
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      {avatar}
      <label className="onb-check-main" htmlFor={id}>
        <span className="onb-check-title">
          {title}
          {titleNote && <small>{titleNote}</small>}
        </span>
        {subtitle && <span className="onb-check-sub">{subtitle}</span>}
      </label>
      {note && <span className="onb-check-note">{note}</span>}
    </div>
  );
}

/** 브랜드 로고 타일 — 흰 타일 + 가는 테두리. 로고 노드는 호출부가 준다. */
export function OnbBrandTile({ children }) {
  const look = useOnbLoginLook();
  // 디자이너 로그인 틀 안 — 디자이너 도구 카드의 아이콘 자리(.login-tool-icon 24, 타일 없음) (PW-1815)
  if (look) return <span className="login-tool-icon login-center">{children}</span>;
  return <span className="onb-brand-tile">{children}</span>;
}

/**
 * 연동 카드 (시안 StepIntegrations 의 카드) — 카드 전체가 누르는 자리다.
 *
 * Props:
 *   logo · name · description
 *   status       'available' | 'connected' | 'soon' | 'rejected'
 *   statusLabel  오른쪽 글씨(「연결」「연결 요청됨」「준비 중」)
 *   onActivate   누르거나 Enter/Space
 *   rejectedMessage · rejectedActionLabel · onRejectedAction
 *                status 'rejected' 일 때만 — 연결을 거절당한 카드(pivit-work PW-2509 «연결 거절»).
 *                카드는 누르는 자리가 아니고, 위 로고·이름 / 빨간 사유 / 아래 오른쪽 버튼 하나다.
 */
export function OnbIntegrationCard({
  logo,
  name,
  description,
  status = 'available',
  statusLabel,
  onActivate,
  testId,
  rejectedMessage,
  rejectedActionLabel,
  onRejectedAction,
}) {
  const look = useOnbLoginLook();
  if (status === 'rejected') {
    // 기획 시안(onboarding A-6 «연결 거절»)의 세로 쌓기 — 로고·이름 / 빨간 사유 / 오른쪽 아래 글자 버튼.
    // 다시 시도가 없으니 카드 전체를 누르는 자리로 두지 않는다.
    return (
      <div className={look ? 'login-tool is-rejected' : 'onb-integ is-rejected'} data-testid={testId}>
        <div className={look ? 'login-tool-row' : 'onb-integ-main'}>
          {logo}
          {look ? <span className="login-tool-name">{name}</span> : <p className="onb-integ-name">{name}</p>}
        </div>
        <p className={look ? 'login-tool-error' : 'onb-integ-error'} role="alert">
          {rejectedMessage}
        </p>
        <div className={look ? 'login-tool-end' : 'onb-integ-end'}>
          <OnbTextButton size="sm" tone="muted" onClick={onRejectedAction}>
            {rejectedActionLabel}
          </OnbTextButton>
        </div>
      </div>
    );
  }
  const disabled = status === 'soon';
  const activate = () => {
    if (!disabled) onActivate?.();
  };
  const keyDown = (e) => {
    if (isEnterKey(e) || e.key === ' ') {
      e.preventDefault();
      activate();
    }
  };
  if (look) {
    // 디자이너 로그인 틀 안 — 디자이너 연동 단계의 도구 카드(.login-tool: 아이콘 · 이름 14/600 · 설명 12 · 오른쪽 작은 버튼,
    // 연결되면 브랜드 선) (PW-1815). 카드 전체가 누르는 자리인 것은 그대로다.
    return (
      <div
        className={cx('login-tool', status === 'connected' && 'is-on')}
        role="button"
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        data-testid={testId}
        onClick={activate}
        onKeyDown={keyDown}
      >
        {logo}
        <div className="login-tool-text">
          <span className="login-tool-name">{name}</span>
          {description && <span className="login-tool-desc">{description}</span>}
        </div>
        <span className={cx('login-tool-btn', status === 'connected' && 'is-on')}>{statusLabel}</span>
      </div>
    );
  }
  return (
    <div
      className={cx('onb-integ', status === 'connected' && 'is-connected', disabled && 'is-disabled')}
      role="button"
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      data-testid={testId}
      onClick={activate}
      onKeyDown={(e) => {
        if (isEnterKey(e) || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      }}
    >
      <div className="onb-integ-main">
        {logo}
        <div>
          <p className="onb-integ-name">{name}</p>
          {description && <p className="onb-integ-desc">{description}</p>}
        </div>
      </div>
      {status === 'available' ? (
        <span className="onb-integ-action">{statusLabel}</span>
      ) : (
        <span className={cx('onb-integ-state', status === 'soon' && 'is-soon')}>{statusLabel}</span>
      )}
    </div>
  );
}

/** 섹션 제목 (시안 선호 설정 SectionDivider) — 굵은 제목 + 오른쪽으로 뻗는 선 + 설명. */
export function OnbSectionTitle({ title, description }) {
  return (
    <div className="onb-section">
      <div className="onb-section-row">
        <span className="onb-section-title">{title}</span>
        <i />
      </div>
      {description && <span className="onb-section-desc">{description}</span>}
    </div>
  );
}

/* ── 완료 (시안 StepComplete) ───────────────────────────── */

/** 완료 화면 틀 — 가운데 정렬, 색종이가 넘치지 않게 잘라 둔다. */
export function OnbCompleteBody({ children, testId }) {
  return (
    <div className="onb-complete" data-testid={testId}>
      {children}
    </div>
  );
}

/** 초록 원 표시 — show 가 true 가 되면 튀어나온다. */
export function OnbCompleteMark({ show = false, children }) {
  const look = useOnbLoginLook();
  // 디자이너 로그인 틀 안 — 디자이너 완료 화면의 큰 원(.login-done 56 · brand-100) (PW-1815)
  if (look) {
    return (
      <div className="login-center">
        <div className="login-done" aria-hidden="true">{children}</div>
      </div>
    );
  }
  return <div className={cx('onb-mark', show && 'is-shown')}>{children}</div>;
}

/** 아래에서 올라오며 나타나기. delay 는 초 단위. */
export function OnbReveal({ show = false, delay = 0, children }) {
  return (
    <div className={cx('onb-reveal', show && 'is-shown')} style={{ transitionDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

/** 요약 목록 상자 — 초대·연동 개수. */
export function OnbSummaryList({ children }) {
  const look = useOnbLoginLook();
  // 디자이너 로그인 틀 안 — 디자이너 완료 화면의 요약 회색 상자(SignupNotice) (PW-1815)
  if (look) return <SignupNotice testId="signup-complete-summary">{children}</SignupNotice>;
  return <div className="onb-summary-list">{children}</div>;
}

const CONFETTI_COLORS = ['#2DBD82', '#16A34A', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];
// 렌더를 순수하게 두려고 모듈에서 한 번만 계산한다.
const CONFETTI_PIECES = Array.from({ length: 30 }, (_, i) => ({
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  left: 10 + (((i * 7 + 13) * 17) % 100) * 0.8,
  delay: ((i * 3 + 7) % 10) * 0.05,
  duration: 1 + ((i * 11 + 5) % 10) * 0.1,
  size: 4 + ((i * 13 + 3) % 10) * 0.6,
  rotation: (i * 37 + 11) % 360,
}));

/** 색종이 — 완료 직후 잠깐. active 가 false 면 그리지 않는다. */
export function OnbConfetti({ active = true }) {
  if (!active) return null;
  return (
    <div className="onb-confetti" aria-hidden>
      {CONFETTI_PIECES.map((p, i) => (
        <i
          key={i}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 1.5,
            background: p.color,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            transform: `rotate(${p.rotation}deg)`,
          }}
        />
      ))}
    </div>
  );
}
