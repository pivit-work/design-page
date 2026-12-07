import { useState } from 'react';
import { MySettingsCanvas } from './components/settings/index.js';
import { useThemeMode } from './components/shared/themeMode.js';
import { EyeGlyph, LockGlyph } from './components/shared/lineIcons.jsx';
import StateSwitcher from './devtools/StateSwitcher.jsx';
import { ASYNC_KNOB, LABEL_KNOB, VOLUME_KNOB, knobKey, resize, useKnobs } from './devtools/knobs.js';
import { stress, stressText } from './devtools/stress.js';
import './admin.css';
import './settings.css';

/**
 * 내 설정 데모 페이지 — MySettingsCanvas 의 배선 의도(정본).
 *
 * 실제 앱(pivit-work)에서는 각 콜백이 API 로 이어진다:
 * - onSaveProfile → PATCH /users/profile (+ preferences timezone)
 * - onAddPhoto / onDeletePhoto → POST /users/avatar / DELETE /users/avatar
 * - onToggleVisibility → PATCH /users/preferences { cardVisibility } (즉시 자동 저장)
 * - onToggleNotif(채널 키) → PATCH /users/preferences { notificationPrefs.channels }
 * - onConnect/Disconnect/SyncIntegration → OAuth 시작 / 해제 / 수동 sync
 * - onChangePassword → PATCH /users/change-password (실패 시 인라인 에러)
 */

const TIMEZONES = [
  { value: 'Asia/Seoul', label: '서울 (GMT+9)' },
  { value: 'Asia/Tokyo', label: '도쿄 (GMT+9)' },
  { value: 'Asia/Singapore', label: '싱가포르 (GMT+8)' },
  { value: 'America/New_York', label: '뉴욕 (GMT-5)' },
  { value: 'America/Los_Angeles', label: 'LA (GMT-8)' },
  { value: 'Europe/London', label: '런던 (GMT+0)' },
  { value: 'UTC', label: 'UTC' },
];

const VIS_ALWAYS = ['이름', '직함', '소속 팀·부서', '상태 (재직/휴가 등)', '근무 시간'];
const VIS_OPTIONAL = [
  { key: 'bio', label: '소개 (Bio)', on: true },
  { key: 'skills', label: '스킬·전문 분야', on: true },
  { key: 'projects', label: '진행 중 프로젝트', on: false },
  { key: 'location', label: '위치', on: true },
  { key: 'links', label: '링크 (LinkedIn 등)', on: false },
  { key: 'time', label: '현지 시간', on: true },
];

const NOTIF_GROUPS_INIT = [
  {
    key: 'snippetHealth',
    title: '스니핏·헬스체크',
    items: [
      { key: 'snippet_remind', label: '스니핏 미제출 리마인더', sub: '오후 5시 이후 미제출 시 알림', on: true },
      { key: 'health_low', label: '헬스체크 급락 감지', sub: '전주 대비 2점 이상 하락 시', on: true },
      { key: 'snippet_digest', label: 'Weekly Digest 생성', sub: '매주 금요일 오후 6시', on: true },
    ],
  },
  {
    key: 'oneOnOneMeeting',
    title: '1on1·회의',
    items: [
      { key: 'oneonone_sched', label: '1on1 일정 알림', sub: '예정 24시간 전', on: true },
      { key: 'oneonone_action', label: '액션 아이템 마감', sub: '마감 D-2 전', on: true },
      { key: 'meeting_done', label: '회의록 처리 완료', sub: 'STT·AI 요약 완료 시', on: false },
    ],
  },
  {
    key: 'okrEval',
    title: 'OKR·평가',
    items: [
      { key: 'okr_risk', label: 'KR 달성 위험 감지', sub: '목표 대비 30% 이상 지연', on: true },
      { key: 'eval_remind', label: '평가 마감 리마인더', sub: '마감 D-7, D-3 알림', on: true },
      { key: 'eval_complete', label: '평가 완료 알림', sub: '매니저 평가 등록 시', on: true },
    ],
  },
  {
    // Slack DM 채널은 개인 연동 탭의 Slack 세부 설정에서 관리 (시안 [F])
    key: 'channel',
    title: '채널',
    items: [
      { key: 'push_web', label: '웹 푸시 알림', sub: '브라우저 알림 허용 필요', on: true },
      { key: 'email_notif', label: '이메일 알림', sub: '주요 알림만 이메일 발송', on: false },
    ],
  },
];

const MOCK_ORG = {
  current: { manager: { name: '홍길동', title: '이사', since: '2025-09-01' }, level: 'L5', dept: 'Leadership', joinDate: '2025-09-01' },
  managerHistory: [{ name: '이순신', title: '팀장', from: '2024-01-01', to: '2024-12-31' }],
  appointmentHistory: [{ date: '2025-09-01', type: '입사', dept: 'Leadership', title: 'CEO' }],
  education: [{ id: 'e1', school: '서울대학교', major: '컴퓨터공학', degree: 'bachelor', from: '2010', to: '2014', status: 'graduated', isFinal: true }],
  career: [{ id: 'c1', company: '카카오', department: '프로덕트실', role: '프로덕트 매니저', from: '2014-07', to: '2022-08' }],
  certifications: [{ id: 'cert1', name: 'PMP', issuer: 'PMI', credentialNo: 'PMP-1029384', issuedDate: '2019-06-01', expiryDate: '2025-06-01' }],
  documents: [{ id: 'd1', docType: 'resume', fileName: '민현식_이력서.pdf', uploadedAt: '2025-08-20' }],
};
const MOCK_PERF = {
  evalHistory: [
    { period: '2025 H1', grade: 'S', evaluator: '홍길동', date: '2025-07-15' },
    { period: '2024 H2', grade: 'A', evaluator: '이순신', date: '2025-01-20' },
    { period: '2024 H1', grade: 'A+', evaluator: '이순신', date: '2024-07-10' },
  ],
};
const MOCK_COMP = {
  current: { amount: 120000000, currency: 'KRW', effectiveDate: '2025-01-01', reason: '승진(CEO)' },
  history: [
    { amount: 100000000, effectiveDate: '2024-01-01', endDate: '2024-12-31', reason: '연봉 조정' },
    { amount: 85000000, effectiveDate: '2023-01-01', endDate: '2023-12-31', reason: '입사' },
  ],
};

/* ── 상태 스위처 ──────────────────────────────────────────────────────────
   등급 배지는 40×40 고정 칸에 관리자가 정의한 라벨이 들어오는 자리다 — 실제로
   긴 라벨이 배지를 넘쳐 사후 수정이 들어갔던 곳(c8dc555). 등급별로 "그 자리에
   실제로 들어올 법한 값" 을 명시해 둔다. */
const GRADE_ALT = {
  S: { long: '기대 이상 달성', latin: 'Exceeds Expectations', raw: 'exceeds' },
  A: { long: '기대 충족', latin: 'Meets Expectations', raw: 'meets_expectations' },
  'A+': { long: '기대 상회 달성', latin: 'Above Expectations', raw: 'above_expectations' },
};
const TITLE_ALT = { long: '최고프로덕트책임자 겸 공동창업자', latin: 'Chief Product Officer', raw: 'chief_product_officer' };
const DEPT_ALT = { long: '리더십·전략기획 총괄본부', latin: 'Leadership & Strategy Division', raw: 'leadership_division' };

const KNOBS = [LABEL_KNOB, ASYNC_KNOB, VOLUME_KNOB];
const SWITCHER_NOTE = '라벨: 등급 배지·직함·부서 / 비동기: 프로필·가족·비밀번호 저장 / 항목 수: 사진·부양가족·평가 이력·학력·경력·자격·문서';

/* 선호 설정 데모 값 — 동의했고 칸마다 값이 든 상태. 값 낱말은 PreferenceTab.jsx 의 선택지 그대로 */
const DEMO_PREFERENCE = {
  agreed: true,
  agreedDate: '2026-09-02',
  feedbackProfile: {
    feedbackTone: 'direct',
    feedbackStyle: 'concise',
    focusAreas: ['성과', '커리어'],
    careerGoal: '3년 안에 제품 조직을 이끄는 리더가 되고 싶습니다.',
    strengths: ['문제 해결', '실행력', '리더십'],
    improveAreas: ['문서화', '시간 관리'],
    personalityTraits: ['executor', 'strategist'],
    growthPoint: '큰 그림을 먼저 공유받으면 더 빠르게 움직입니다. 피드백은 구체적인 예시와 함께 주시면 좋습니다.',
  },
  communicationPreference: {
    responseSpeed: 'same_day',
    meetingTimeSlots: ['morning', 'afternoon'],
    focusHoursStart: '14:00',
    focusHoursEnd: '16:00',
  },
};
const DEMO_PREFERENCE_EMPTY = { agreed: false, agreedDate: null, feedbackProfile: {}, communicationPreference: {} };

export default function SettingsPage() {
  const { values: knobs, set: setKnob, reset: resetKnobs } = useKnobs(KNOBS);
  const labelMode = knobs.labels;
  const asyncMode = knobs.async;
  const volume = knobs.volume;

  const [tab, setTab] = useState('my_profile');
  // 화면 모드 — «화면» 탭이 고르고, 저장·화면 적용은 shared/themeMode.js (기본 라이트)
  const [themeMode, setThemeMode] = useThemeMode();
  const [preference, setPreference] = useState(DEMO_PREFERENCE);
  const [photos, setPhotos] = useState([{ id: 'p1', url: 'https://i.pravatar.cc/150?img=11' }]);
  const [activePhotoId, setActivePhotoId] = useState('p1');
  const [saveState, setSaveState] = useState('idle');
  const [visOptional, setVisOptional] = useState(VIS_OPTIONAL);
  const [notifGroups, setNotifGroups] = useState(NOTIF_GROUPS_INIT);
  const [slackDm, setSlackDm] = useState(true);
  const [gcalConnected, setGcalConnected] = useState(true);
  const [pwState, setPwState] = useState({ saving: false, saved: false, error: null });
  const [familySaveState, setFamilySaveState] = useState('idle');
  const [family, setFamily] = useState({
    maritalStatus: 'married',
    emergencyContact: { name: '이하나', relation: '배우자', phone: '010-9876-5432' },
    dependents: [{ id: 'dep1', name: '민지우', relation: 'child', dateOfBirth: '2019-05-02', isDependent: true }],
  });
  const [org, setOrg] = useState(MOCK_ORG);

  const profile = {
    name: '민현식',
    displayName: '데이빗 민 (민현식)',
    title: stress('CEO', labelMode, TITLE_ALT),
    email: 'david@pivit.work',
    phone: '010-1234-5678',
    personalEmail: 'david.min@gmail.com',
    dateOfBirth: '1988-03-14',
    gender: 'male',
    nationality: '대한민국',
    address: '서울시 마포구 월드컵북로 400',
    bio: 'Pivit 공동창업자. 일하는 맥락을 기억하는 HR을 만듭니다.',
    location: '서울 마포구',
    workStart: '09:00',
    workEnd: '18:00',
    timezone: 'Asia/Seoul',
    joinDate: '2025-09-01',
  };

  /* ── knob 적용 ──────────────────────────────────────────────────────────
     기본값(knob 미조작)에서는 아래 파생값이 모두 원본과 동일하다. */
  const dept = stress('Leadership', labelMode, DEPT_ALT);
  const evalHistory = resize(
    MOCK_PERF.evalHistory.map((e) => ({ ...e, grade: stress(e.grade, labelMode, GRADE_ALT[e.grade]) })),
    volume,
    { count: 24, clone: (e, i) => ({ ...e, period: `${2025 - Math.floor(i / 2)} H${(i % 2) + 1}` }) },
  );
  const viewOrg = {
    ...org,
    education: resize(org.education, volume, { count: 12, clone: (r, i) => ({ ...r, id: `edu-x${i}` }) }),
    career: resize(org.career, volume, { count: 12, clone: (r, i) => ({ ...r, id: `car-x${i}` }) }),
    certifications: resize(org.certifications, volume, { count: 12, clone: (r, i) => ({ ...r, id: `cert-x${i}` }) }),
    documents: resize(org.documents, volume, { count: 12, clone: (r, i) => ({ ...r, id: `doc-x${i}` }) }),
    current: { ...org.current, dept },
  };
  const viewFamily = {
    ...family,
    dependents: resize(family.dependents, volume, { count: 12, clone: (d, i) => ({ ...d, id: `dep-x${i}` }) }),
  };
  const viewPhotos = resize(photos, volume, { count: 5, clone: (p, i) => ({ ...p, id: `${p.id}-x${i}` }) });
  const viewActivePhotoId = viewPhotos.some((p) => p.id === activePhotoId)
    ? activePhotoId
    : (viewPhotos[0]?.id ?? null);

  // 비동기 knob 은 시뮬레이션 상태를 덮어쓴다 — 0.5초 만에 지나가 버리는
  // '저장 중' 을 붙잡아 두고, 코드에 경로가 없는 '실패' 를 만들어 낸다.
  const effProfileSave = asyncMode === 'loading' ? 'saving' : asyncMode === 'error' ? 'error' : saveState;
  const effFamilySave = asyncMode === 'loading' ? 'saving' : asyncMode === 'error' ? 'error' : familySaveState;
  const effPwState =
    asyncMode === 'loading'
      ? { saving: true, saved: false, error: null }
      : asyncMode === 'error'
        ? { saving: false, saved: false, error: '현재 비밀번호가 일치하지 않습니다.' }
        : pwState;

  const myProfile = {
    displayName: profile.displayName,
    dept,
    bio: profile.bio,
    basicPairs: [
      { label: '위치', value: profile.location },
      { label: '이메일', value: profile.email },
      { label: '전화번호', value: profile.phone },
    ],
    orgPairs: [
      { label: '현재 매니저', value: stressText('홍길동 (이사)', labelMode) },
      { label: '레벨', value: 'L5' },
      { label: '입사일', value: profile.joinDate },
      { label: '소속', value: dept },
    ],
    latestEval: evalHistory[0] ?? null,
    compCurrent: { amount: MOCK_COMP.current.amount, effectiveDate: MOCK_COMP.current.effectiveDate },
  };

  let idc = 100;
  const addOrgRecord = (type, payload) =>
    setOrg((prev) => ({ ...prev, [type]: [...prev[type], { id: `n${++idc}`, ...payload }] }));
  const updateOrgRecord = (type, id, payload) =>
    setOrg((prev) => ({ ...prev, [type]: prev[type].map((r) => (r.id === id ? { ...r, ...payload } : r)) }));
  const deleteOrgRecord = (type, id) =>
    setOrg((prev) => ({ ...prev, [type]: prev[type].filter((r) => r.id !== id) }));

  const handleSaveProfile = () => {
    setSaveState('saving');
    setTimeout(() => {
      setSaveState('saved');
      setTimeout(() => setSaveState('idle'), 2000);
    }, 500);
  };

  const integrations = [
    {
      id: 'slack',
      name: 'Slack',
      logo: '/icons-brand/slack.svg',
      connected: true,
      managedByOrg: true,
      desc: '스니핏 알림, 1on1 요약을 Slack DM으로 수신합니다. 워크스페이스 연결은 어드민이 관리합니다.',
      metaLines: ['david@pivit.work'],
      subSettingsTitle: '알림 채널',
      subSettings: [{ key: 'slack_dm', label: 'Slack DM 알림', on: slackDm }],
    },
    {
      id: 'google',
      name: 'Google Calendar',
      logo: '/icons-solid/calendar-check-02.svg',
      connected: gcalConnected,
      syncable: true,
      desc: '1on1·회의 일정을 자동으로 가져옵니다.',
      metaLines: gcalConnected ? ['david@pivit.work 계정으로 연결됨', '마지막 동기화: 5분 전'] : [],
    },
    {
      id: 'github',
      name: 'GitHub',
      logo: '/icons-brand/github.svg',
      connected: false,
      comingSoon: true,
      desc: '커밋·PR 활동을 스니핏 근거로 연결합니다.',
    },
  ];

  return (
    <div className="content-area">
      <MySettingsCanvas
      key={knobKey(knobs)}
      activeTab={tab}
      onTabChange={setTab}
      themeMode={themeMode}
      onThemeModeChange={setThemeMode}
      me={{ name: '민현식', title: profile.title, initial: '민', color: '#EC4899' }}
      myProfile={myProfile}
      onEditProfile={() => setTab('profile_basic')}
      family={viewFamily}
      familySaveState={effFamilySave}
      onSaveFamily={(input) => {
        setFamily((prev) => ({ ...prev, ...input }));
        setFamilySaveState('saving');
        setTimeout(() => {
          setFamilySaveState('saved');
          setTimeout(() => setFamilySaveState('idle'), 2000);
        }, 400);
      }}
      onAddDependent={(input) =>
        setFamily((prev) => ({ ...prev, dependents: [...prev.dependents, { id: `dep${Date.now()}`, isDependent: true, ...input }] }))
      }
      onDeleteDependent={(id) =>
        setFamily((prev) => ({ ...prev, dependents: prev.dependents.filter((d) => d.id !== id) }))
      }
      org={viewOrg}
      onAddOrgRecord={addOrgRecord}
      onUpdateOrgRecord={updateOrgRecord}
      onDeleteOrgRecord={deleteOrgRecord}
      onUploadDocument={(docType, file) => addOrgRecord('documents', { docType, fileName: file.name, uploadedAt: '오늘' })}
      onDownloadDocument={() => {}}
      onDeleteDocument={(id) => deleteOrgRecord('documents', id)}
      performance={{ ...MOCK_PERF, evalHistory }}
      compensation={MOCK_COMP}
      profile={profile}
      timezoneOptions={TIMEZONES}
      photos={viewPhotos}
      activePhotoId={viewActivePhotoId}
      maxPhotos={5}
      minPhotos={0}
      onSelectPhoto={setActivePhotoId}
      onAddPhoto={(file) => {
        const id = `p${Date.now()}`;
        setPhotos((prev) => [...prev, { id, url: URL.createObjectURL(file) }]);
        setActivePhotoId(id);
      }}
      onDeletePhoto={(id) => {
        setPhotos((prev) => {
          const next = prev.filter((p) => p.id !== id);
          if (activePhotoId === id) setActivePhotoId(next[0] ? next[0].id : null);
          return next;
        });
      }}
      profileSaveState={effProfileSave}
      onSaveProfile={handleSaveProfile}
      preference={preference}
      onSavePreference={({ value }) => setPreference((p) => ({
        ...p,
        agreed: true,
        agreedDate: p.agreedDate || '2026-10-27',
        feedbackProfile: { ...p.feedbackProfile, ...value },
        communicationPreference: { ...p.communicationPreference, ...value },
      }))}
      onWithdrawPreference={() => setPreference(DEMO_PREFERENCE_EMPTY)}
      visibilityGroups={[
        {
          key: 'always',
          tone: 'green',
          icon: <LockGlyph size={20} aria-hidden />,
          title: '항상 공개',
          desc: '모든 팀원에게 항상 표시됩니다. 변경할 수 없습니다.',
          locked: true,
          badgeLabel: '공개 고정',
          items: VIS_ALWAYS.map((label, i) => ({ key: `always-${i}`, label })),
        },
        {
          key: 'optional',
          tone: 'brand',
          icon: <EyeGlyph size={20} aria-hidden />,
          title: '선택 공개',
          desc: '내가 직접 공개 여부를 결정합니다.',
          locked: false,
          items: visOptional,
        },
      ]}
      onToggleVisibility={(key, next) =>
        setVisOptional((prev) => prev.map((i) => (i.key === key ? { ...i, on: next } : i)))
      }
      notifGroups={notifGroups}
      onToggleNotif={(key, next) =>
        setNotifGroups((prev) =>
          prev.map((g) => ({
            ...g,
            items: g.items.map((i) => (i.key === key ? { ...i, on: next } : i)),
          })),
        )
      }
      integrations={integrations}
      onConnectIntegration={(id) => id === 'google' && setGcalConnected(true)}
      onDisconnectIntegration={(id) => id === 'google' && setGcalConnected(false)}
      onSyncIntegration={() => {}}
      onToggleIntegrationSetting={(id, key, next) => key === 'slack_dm' && setSlackDm(next)}
      passwordState={effPwState}
      onChangePassword={() => {
        setPwState({ saving: true, saved: false, error: null });
        setTimeout(() => {
          setPwState({ saving: false, saved: true, error: null });
          setTimeout(() => setPwState({ saving: false, saved: false, error: null }), 2000);
        }, 500);
      }}
      sessions={[]}
      onLogout={() => {}}
      />
      <StateSwitcher
        spec={KNOBS}
        values={knobs}
        onChange={setKnob}
        onReset={resetKnobs}
        note={SWITCHER_NOTE}
      />
    </div>
  );
}
