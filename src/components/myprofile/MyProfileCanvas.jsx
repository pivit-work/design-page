import { useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import Button from '../shared/Button.jsx';

/**
 * MyProfileCanvas — 내 프로필 페이지 정본 (읽기 전용 표출).
 *
 * pivit-specs `K. 내-설정/Public-Card/my-profile-view.jsx` 시안 + 정책
 * `screen-my-profile.policy.md` v1.0 을 design-page 토큰/프리미티브(admin-card,
 * admin-section-label, admin-notif-btn, msc-hero-*, msc-pairs, msc-comp-grid,
 * msc-amount)로 포팅한 것. 스타일은 settings.css(msc-*) + admin.css + myprofile.css(mp-*).
 *
 * 순수/controlled 컴포넌트 — 데이터는 전부 props, 사용자 액션은 on* 콜백으로 방출한다.
 * 편집·사진 업로드는 이 화면에서 처리하지 않고 내 설정(`/settings`)으로 위임한다
 * (onEdit / onEditPhoto). 보상 마스킹 토글만 세션 로컬 state 로 관리한다.
 *
 * 보상 지연 조회(정책 §5 「보상 조회 = `보기` 최초 클릭 시 lazy」): `onRevealComp` 를 주면
 * 보상 금액을 미리 받지 않은 채로 마스킹만 그리고, 처음 `보기` 를 누를 때 이 콜백으로 조회를
 * 맡긴다. 진행 상태는 `compensationStatus`(idle·loading·loaded·error)로 받는다. 실패하면
 * 마스킹을 유지하고 안내를 띄우며, `보기` 를 다시 누르면 재조회한다.
 *
 * 경로 `/me` — 항상 요청자 본인. 직속 팀원 목록·타인 카드는 설계상 제외.
 *
 * 조직·인사 카드 (정책 v1.4 §3·§4 · pivit-work PW-1473):
 * - 맨 앞 «사번»(`org.employeeCode`). «직급 / 직책» 은 `{직급} / {직책}`, 없는 쪽은 `—`.
 * - 직급 옆 공개 상태 딱지 — `jobLevelPublic` 이 true 면 «공개 중», false 면 «비공개», 직급이 비면
 *   «직급 미등록»(누를 수 없음). `jobLevelPublic` 이 null 이면(공개 범위를 못 읽음) 그리지 않는다.
 *   누르면 `onJobLevelVisibility` — 토글은 이 화면이 아니라 내 설정 공개 범위 탭에서 한다.
 * - `orgStatus` 'loading' 이면 값 자리에 자리 표시 막대, 'error' 면 칸 대신 `orgError`(화면이 넘긴 안내)를 그린다.
 */

const DEFAULT_LABELS = {
  hero: {
    edit: '프로필 편집',
    uploadPhoto: '사진 업로드',
    changePhoto: '사진 변경',
    bioEmpty: '자기소개가 아직 없습니다. 내 설정에서 추가하세요.',
  },
  basic: {
    section: '기본 정보',
    email: '이메일',
    slack: '슬랙',
    location: '위치',
    workHours: '근무 시간',
    skills: '스킬',
    // 개인 입력 3종의 나머지 둘 (기획서 코어 §1-3-g D · 시안 settings-app.jsx 내 프로필 보기)
    expertise: '업무 전문 분야',
    currentWorks: '수행 중인 주요 업무',
    projects: '참여 프로젝트',
  },
  org: {
    section: '조직 · 인사 정보',
    managed: '어드민 관리 · 읽기 전용',
    employeeCode: '사번',
    employmentType: '고용 형태',
    joinDate: '입사일',
    position: '직급 / 직책',
    dept: '소속',
    manager: '현재 매니저',
    levelPublic: '공개 중',
    levelPrivate: '비공개',
    levelUnset: '직급 미등록',
  },
  comp: {
    section: '보상 정보',
    sensitive: '본인만 열람 · 민감',
    won: (text) => `${text} 원`,
    reveal: '보기',
    hide: '가리기',
    salaryTotal: '기본급 (연)',
    effectiveDate: '적용일',
    empty: '등록된 보상 정보가 없습니다.',
    loadError: '보상 정보를 불러오지 못했습니다.',
    ssot: '보상 데이터는 어드민(HR)이 관리하는 단일 출처이며, 이 화면은 표시·마스킹 전용입니다.',
  },
  dash: '',
};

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

/* ── 값 정규화 ── */
function orDash(value, dash) {
  if (value == null) return dash;
  if (Array.isArray(value)) return value.length ? value.join(', ') : dash;
  const s = String(value).trim();
  return s === '' ? dash : s;
}

/* ── 보상 마스킹 ── */
/* 원화는 «원», 그 밖의 통화는 통화 코드 — 내 설정 보상 탭과 같다(PW-1477). */
const withCurrency = (text, currency, won) => (!currency || currency === 'KRW' ? won(text) : `${text} ${currency}`);
const SALARY_MASK = '●●●,●●●,●●●';
function formatAmount(amount, currency, won) {
  if (amount == null || amount === '') return '';
  const n = typeof amount === 'string' ? Number(amount) : amount;
  if (Number.isNaN(n)) return '';
  return withCurrency(n.toLocaleString('ko-KR'), currency, won);
}

function Card({ children, className = '', testId }) {
  return (
    <div className={`admin-card msc-card ${className}`.trim()} data-testid={testId}>
      {children}
    </div>
  );
}

function Pair({ label, value, dash, testId, loading = false, children }) {
  return (
    <div>
      <div className="msc-pair-label">{label}</div>
      <div className="msc-pair-value" data-testid={testId}>
        {loading ? <Skeleton inline width={96} height={13} /> : orDash(value, dash)}
        {!loading && children}
      </div>
    </div>
  );
}

/* ── 직급 공개 상태 딱지 — 내 설정 공개 범위와 같은 딱지(msc-vis-badge: 초록 = 켜짐, 회색 = 꺼짐) ── */
function JobLevelVisibilityBadge({ hasLevel, isPublic, onClick, L }) {
  if (!hasLevel) {
    return (
      <StatusBadge className="msc-vis-badge is-muted mp-vis-badge" data-testid="myprofile-joblevel-badge" data-state="unset">
        {L.org.levelUnset}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge
      as={onClick ? 'button' : 'span'}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`msc-vis-badge ${isPublic ? 'is-green' : 'is-muted'} mp-vis-badge${onClick ? ' is-link' : ''}`}
      data-testid="myprofile-joblevel-badge"
      data-state={isPublic ? 'public' : 'private'}
    >
      {isPublic ? L.org.levelPublic : L.org.levelPrivate}
    </StatusBadge>
  );
}

/* ── 히어로 아바타: 사진 있으면 이미지(로드 실패 시 이니셜 폴백), 없으면 이니셜 ──
   이니셜 원의 색은 공용 사람 원(`Avatar`, avatar.css)과 같다 — 색을 안 주면 브랜드 색
   (`--text-brand-tertiary`), 바탕은 그 색을 14% 깐 원 (PW-1936, 파란 #4F6AF5 를 걷었다). */
function HeroAvatar({ photoUrl, initial, color }) {
  const [imgError, setImgError] = useState(false);
  const showImg = Boolean(photoUrl) && !imgError;
  const tint = color || 'var(--text-brand-tertiary)';
  const style = showImg
    ? undefined
    : { background: `color-mix(in srgb, ${tint} 14%, var(--bg-primary))`, color: tint };
  return (
    <div className="msc-hero-avatar mp-hero-avatar" style={style} data-testid="myprofile-hero-avatar">
      {showImg ? (
        <img src={photoUrl} alt="" onError={() => setImgError(true)} />
      ) : (
        initial
      )}
    </div>
  );
}

export default function MyProfileCanvas({
  me = {},
  org = null,
  compensation = null,
  isAdmin = false,
  compensationStatus = 'loaded',
  onRevealComp,
  orgStatus = 'loaded',
  orgError = null,
  jobLevelPublic = null,
  onJobLevelVisibility,
  onEdit,
  onEditPhoto,
  labels: providedLabels,
  // baseUrl 은 향후 아이콘/에셋 경로 스레딩용 (현재 인라인 SVG 미사용).
  baseUrl = '/',
}) {
  const L = merge(DEFAULT_LABELS, providedLabels);
  const [revealComp, setRevealComp] = useState(false);

  const dash = L.dash;
  const cur = org || {};
  const manager = cur.manager
    ? `${cur.manager.name}${cur.manager.title ? ` (${cur.manager.title})` : ''}`
    : dash;
  // 정책 §3 «직급 / 직책» · §8 직급이 비면 ` / {직책}`, 둘 다 비면 빈칸.
  // 빈 값 표시(dash)를 빈 글로 넘기면(pivit-work PW-3482 «빈 값은 공란») 기획 화면(settings-app.jsx «${level} / ${position}»)대로 « / 팀 리드».
  const hasLevel = Boolean(cur.level && String(cur.level).trim());
  const position =
    hasLevel || cur.position ? `${hasLevel ? cur.level : dash} / ${cur.position || dash}` : dash;
  const orgLoading = orgStatus === 'loading';

  const comp = compensation && compensation.current ? compensation.current : null;
  const compRevealed = (isAdmin || revealComp) && Boolean(comp);
  // 지연 조회 중이면 아직 금액이 없어도 마스킹 카드와 `보기` 를 그린다(빈 상태로 단정하지 않는다).
  const compPending =
    !isAdmin && typeof onRevealComp === 'function' && compensationStatus !== 'loaded';
  const compFailed = compPending && compensationStatus === 'error';
  const onCompToggle = () => {
    if (compPending && compensationStatus !== 'loading' && (!revealComp || compFailed)) {
      onRevealComp();
      setRevealComp(true);
      return;
    }
    setRevealComp((v) => !v);
  };

  const hasPhoto = Boolean(me.avatarUrl);
  const heroMeta = [me.title, cur.dept ?? me.dept].filter(Boolean).join(' · ');

  return (
    <div className="mp-page" data-baseurl={baseUrl} data-testid="my-profile-canvas">
      {/* ── 히어로 ── */}
      <Card testId="myprofile-hero-card">
        <div className="msc-hero">
          <HeroAvatar photoUrl={me.avatarUrl} initial={me.initial} color={me.color} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="msc-hero-name" data-testid="myprofile-name">{me.name}</div>
            {me.displayName && (
              <div className="msc-hero-sub" data-testid="myprofile-display-name">{me.displayName}</div>
            )}
            {heroMeta && <div className="msc-hero-meta" data-testid="myprofile-hero-meta">{heroMeta}</div>}
          </div>
          <div className="mp-hero-actions">
            {onEditPhoto && (
              <Button
                variant="secondary"
                size="sm"
                className="admin-notif-btn"
                onClick={onEditPhoto}
                data-testid="myprofile-photo-btn"
              >
                {hasPhoto ? L.hero.changePhoto : L.hero.uploadPhoto}
              </Button>
            )}
            {onEdit && (
              <Button
                variant="secondary"
                size="sm"
                className="admin-notif-btn"
                onClick={onEdit}
                title={L.hero.edit}
                data-testid="myprofile-edit-btn"
              >
                {L.hero.edit}
              </Button>
            )}
          </div>
        </div>
        <p
          className={`msc-hero-bio${me.bio ? '' : ' mp-bio-empty'}`}
          data-testid="myprofile-bio"
        >
          {me.bio || L.hero.bioEmpty}
        </p>
      </Card>

      {/* ── 기본 정보 ── */}
      <Card testId="myprofile-basic-card">
        <div className="admin-section-label">{L.basic.section}</div>
        <div className="msc-pairs">
          <Pair label={L.basic.email} value={me.email} dash={dash} testId="myprofile-basic-email" />
          <Pair label={L.basic.slack} value={me.slack} dash={dash} testId="myprofile-basic-slack" />
          <Pair label={L.basic.location} value={me.location} dash={dash} testId="myprofile-basic-location" />
          <Pair label={L.basic.workHours} value={me.workHours} dash={dash} testId="myprofile-basic-workhours" />
          <Pair label={L.basic.expertise} value={me.expertise} dash={dash} testId="myprofile-basic-expertise" />
          <Pair label={L.basic.skills} value={me.skills} dash={dash} testId="myprofile-basic-skills" />
          <Pair label={L.basic.currentWorks} value={me.currentWorks} dash={dash} testId="myprofile-basic-current-works" />
          <Pair label={L.basic.projects} value={me.projects} dash={dash} testId="myprofile-basic-projects" />
        </div>
      </Card>

      {/* ── 조직 · 인사 정보 (어드민 관리 · 읽기 전용) ── */}
      <Card testId="myprofile-org-card">
        <div className="admin-section-label">
          {L.org.section} <span className="mp-section-sub">({L.org.managed})</span>
        </div>
        {orgStatus === 'error' ? (
          <div data-testid="myprofile-org-error">{orgError}</div>
        ) : (
          <div className="msc-pairs" aria-busy={orgLoading || undefined}>
            <Pair label={L.org.employeeCode} value={cur.employeeCode} dash={dash} loading={orgLoading} testId="myprofile-org-employee-code" />
            <Pair label={L.org.employmentType} value={cur.employmentType} dash={dash} loading={orgLoading} testId="myprofile-org-employment" />
            <Pair label={L.org.joinDate} value={cur.joinDate} dash={dash} loading={orgLoading} testId="myprofile-org-joindate" />
            <Pair label={L.org.position} value={position} dash={dash} loading={orgLoading} testId="myprofile-org-position">
              {jobLevelPublic !== null && (
                <JobLevelVisibilityBadge
                  hasLevel={hasLevel}
                  isPublic={jobLevelPublic === true}
                  onClick={onJobLevelVisibility}
                  L={L}
                />
              )}
            </Pair>
            <Pair label={L.org.dept} value={cur.dept ?? me.dept} dash={dash} loading={orgLoading} testId="myprofile-org-dept" />
            <Pair label={L.org.manager} value={manager} dash={dash} loading={orgLoading} testId="myprofile-org-manager" />
          </div>
        )}
      </Card>

      {/* ── 보상 정보 (본인만 · 마스킹) ── */}
      <Card testId="myprofile-comp-card">
        <div className="mp-section-head">
          <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>
            {L.comp.section} <span className="mp-section-sub">({L.comp.sensitive})</span>
          </div>
          {(comp || compPending) && !isAdmin && (
            <Button
              variant={revealComp && !compFailed ? 'primary' : 'secondary'}
              size="sm"
              className="admin-notif-btn"
              onClick={onCompToggle}
              disabled={compensationStatus === 'loading'}
              data-testid="myprofile-comp-reveal"
            >
              {revealComp && !compFailed ? L.comp.hide : L.comp.reveal}
            </Button>
          )}
        </div>
        {comp || compPending ? (
          <>
            <div className="msc-comp-grid">
              <div>
                <div className="msc-pair-label">{L.comp.salaryTotal}</div>
                <span
                  className={`msc-amount${compRevealed ? '' : ' is-masked'}`}
                  data-testid="myprofile-comp-amount"
                >
                  {compRevealed ? formatAmount(comp.amount, comp.currency, L.comp.won) : withCurrency(SALARY_MASK, comp && comp.currency, L.comp.won)}
                </span>
              </div>
              <div>
                <div className="msc-pair-label">{L.comp.effectiveDate}</div>
                <div className="msc-pair-value" data-testid="myprofile-comp-effective">
                  {(comp && comp.effectiveDate) || ''}
                </div>
              </div>
            </div>
            {compFailed && (
              <p className="mp-comp-note" role="alert" data-testid="myprofile-comp-error">
                {L.comp.loadError}
              </p>
            )}
            <p className="mp-comp-note">{L.comp.ssot}</p>
          </>
        ) : (
          <div className="msc-empty-state" data-testid="myprofile-comp-empty">{L.comp.empty}</div>
        )}
      </Card>
    </div>
  );
}
