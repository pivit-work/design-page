/**
 * 조직도 「스쿼드」 탭 데모 데이터 — `OrgChartPage.jsx` 가 import 한다 (Figma 16605:49720).
 *
 * 모양은 `SquadCanvas` 의 props 계약 그대로다:
 *  - `SQUAD_PEOPLE`   명부 — `avatar` 는 이름 글자, 사진은 `photoUrl`. `status` 는 조직도 카드와 같은 재직 상태.
 *  - `SQUADS`         스쿼드 원장 — `members[].capacitySetBy` 가 없으면 「캐파 미설정」(합계 제외).
 *  - `PROJECT_OPTIONS` 조직의 프로젝트 — 카드 「담당 프로젝트」 추가 드롭다운의 후보.
 *
 * 숫자는 시안의 값을 따른다 — 커트 Phase1 40 + GTM 70 = 110(과부하), 오민준 GTM 캐파 미설정.
 * GTM 스쿼드만 종료일이 데모 「오늘」(2026-10-25) 앞이다 — 시안의 「종료일이 지난 진행중 스쿼드」 띠(17757:35809)를 보여 준다.
 */

const PHOTO = {
  커트: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=face',
  김서윤: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=face',
  강태양: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop&crop=face',
  최현우: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop&crop=face',
  김지수: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop&crop=face',
  정다은: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop&crop=face',
  박우진: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&h=100&fit=crop&crop=face',
  이서현: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&h=100&fit=crop&crop=face',
  박은지: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=100&h=100&fit=crop&crop=face',
};

const person = (id, name, title, team, extra = {}) => ({
  id, name, avatar: name.slice(0, 2), title, team, photoUrl: PHOTO[name] || null, ...extra,
});

export const SQUAD_PEOPLE = [
  person('u-kurt', '커트', '매니저', '프로덕트개발팀', { color: '#2e90fa', status: 'working' }),
  person('u-seoyun', '김서윤', '사원', 'People팀', { color: '#53b1fd', status: 'working' }),
  person('u-taeyang', '강태양', '대리', '프론트엔드', { color: '#3ccb7f', status: 'working' }),
  person('u-hyunwoo', '최현우', '과장', '백엔드개발', { color: '#9b8afb', status: 'standby' }),
  person('u-jisu', '김지수', '사원', 'UIUX 디자인', { color: '#ff692e', status: 'working' }),
  person('u-daeun', '정다은', '매니저', '비즈니스개발팀', { color: '#e478fa', status: 'working' }),
  person('u-woojin', '박우진', '매니저', '경영지원본부', { color: '#fac515', status: 'leave' }),
  person('u-seohyun', '이서현', '대리', 'People팀', { color: '#7a5af8', status: 'working' }),
  person('u-eunji', '박은지', '대리', 'UIUX 디자인', { color: '#ee46bc', status: 'working' }),
  // 사진이 없는 사람 — 이름 글자 동그라미로 선다.
  person('u-minjun', '오민준', '대리', '비즈니스개발팀', { color: '#0ba5ec', status: 'working' }),
  person('u-dahee', '윤다희', '사원', '프론트엔드', { color: '#17b26a', status: 'working' }),
];

/** 배정 한 줄 — 캐파(`allocationPct`)를 정한 사람은 본인이다(`capacitySetBy: 'self'`). */
const m = (userId, sharePct, allocationPct, role = 'member') => (
  allocationPct == null
    ? { userId, role, sharePct, allocationPct: 0 }
    : { userId, role, sharePct, allocationPct, capacitySetBy: 'self' }
);

export const PROJECT_OPTIONS = [
  { id: 'pj-phase1', name: 'Phase 1 개발', description: '핵심 제품 출시', status: 'active' },
  { id: 'pj-ds', name: '디자인 시스템 foundation 제작', status: 'planned' },
  { id: 'pj-insight', name: 'AI 인사이트 리포트', status: 'active' },
  { id: 'pj-gtm', name: 'GTM 런칭 캠페인', status: 'planned' },
  { id: 'pj-hr', name: 'HR 데이터 파이프라인', status: 'active' },
];

export const SQUADS = [
  {
    id: 'sq-phase1', kind: 'squad', name: 'Phase1 개발',
    mission: 'Phase 1 핵심 제품을 출시 가능한 품질로 완성한다',
    color: '#2e90fa', status: 'active', startDate: '2026-07-25', endDate: '2026-12-30',
    members: [
      m('u-seoyun', 30, 50), m('u-taeyang', 22, 45), m('u-hyunwoo', 18, 30),
      m('u-kurt', 15, 40, 'lead'), m('u-jisu', 7, 12),
    ],
    projects: [
      { id: 'pj-phase1', name: 'Phase 1 개발', status: 'active', progress: 38, isPrimary: true, linkedSquads: [{ squadId: 'sq-phase1', name: 'Phase1 개발' }] },
      { id: 'pj-ds', name: '디자인 시스템 foundation 제작', status: 'planned', progress: 8, isPrimary: false, primarySquadName: 'HR 데이터 스쿼드', canOpen: false, linkedSquads: [{ squadId: 'sq-phase1', name: 'Phase1 개발' }, { squadId: 'sq-hr', name: 'HR 데이터 스쿼드' }] },
    ],
  },
  {
    id: 'sq-insight', kind: 'squad', name: 'AI 인사이트 스쿼드',
    mission: '회의·스니핏 데이터를 AI 인사이트로 전환한다',
    color: '#7a5af8', status: 'done', startDate: '2026-01-25', endDate: '2026-06-30',
    members: [
      m('u-seoyun', 30, 50), m('u-taeyang', 22, 45), m('u-hyunwoo', 18, 30), m('u-daeun', 35, 60, 'lead'),
    ],
    projects: [
      { id: 'pj-insight', name: 'AI 인사이트 리포트', status: 'active', progress: 72, isPrimary: true, linkedSquads: [{ squadId: 'sq-insight', name: 'AI 인사이트 스쿼드' }] },
    ],
  },
  {
    id: 'sq-pipeline', kind: 'squad', name: 'AI 파이프라인 구축 및 하네스 엔지니어링',
    mission: '모델 평가 하네스와 데이터 파이프라인을 세운다',
    color: '#f79009', status: 'active', startDate: '2026-09-02', endDate: '2027-03-31',
    members: [m('u-woojin', 15, 70, 'lead'), m('u-eunji', 40, 30)],
    projects: [],
  },
  {
    id: 'sq-gtm', kind: 'tf', name: 'GTM 스쿼드',
    mission: '출시 메시지와 판매 채널을 준비한다',
    color: '#d444f1', status: 'active', startDate: '2026-07-01', endDate: '2026-10-15',
    members: [m('u-kurt', 15, 70, 'lead'), m('u-minjun', 0, null), m('u-dahee', 25, 20)],
    projects: [
      { id: 'pj-gtm', name: 'GTM 런칭 캠페인', status: 'planned', progress: 0, isPrimary: true, linkedSquads: [{ squadId: 'sq-gtm', name: 'GTM 스쿼드' }] },
    ],
  },
  {
    id: 'sq-hr', kind: 'squad', name: 'HR 데이터 스쿼드',
    mission: '인사 데이터를 한 곳에 모아 리포트로 잇는다',
    color: '#6172f3', status: 'planned', startDate: '2026-11-01', endDate: null,
    members: [m('u-seohyun', 100, 30, 'lead')],
    projects: [
      { id: 'pj-hr', name: 'HR 데이터 파이프라인', status: 'active', progress: 12, isPrimary: true, linkedSquads: [{ squadId: 'sq-hr', name: 'HR 데이터 스쿼드' }] },
      { id: 'pj-ds', name: '디자인 시스템 foundation 제작', status: 'planned', progress: 8, isPrimary: true, linkedSquads: [{ squadId: 'sq-phase1', name: 'Phase1 개발' }, { squadId: 'sq-hr', name: 'HR 데이터 스쿼드' }] },
    ],
  },
];

/* ── 「항목 수: 아주 많음」 — 기본 데모의 10배 ───────────────────────────────
   사람 110명 · 팀 70개 · 스쿼드 50개 · 사업장 받침 3개. 기본 명부·원장을 그대로 두고 그 뒤에 만든 것을 붙인다.
   무대(한눈에)가 큰 조직에서도 읽히는지, 그리는 속도가 버티는지 보는 데 쓴다. 난수는 씨앗이 정해져 있어 늘 같은 그림이다. */
const BULK_SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'];
const BULK_GIVEN = ['민서', '도윤', '하준', '서연', '지호', '수아', '예준', '지유', '시우', '하린', '주원', '채원', '건우', '소율', '유준', '다인', '현준', '나은', '선우', '지안', '은호', '가윤', '태윤', '서아', '준서'];
const BULK_TITLES = ['사원', '사원', '대리', '대리', '과장', '매니저', '차장'];
const BULK_TEAM_HEADS = ['플랫폼', '결제', '검색', '추천', '데이터', '인프라', '보안', '모바일', '웹', '디자인', '브랜드', '콘텐츠', '영업', '파트너', '고객성공', '재무', '법무', '채용', '교육', '운영', '품질'];
const BULK_TEAM_TAILS = ['1팀', '2팀', '기획팀', '운영팀'];
const BULK_SQUAD_HEADS = ['온보딩', '결제 전환', '검색 품질', '추천 모델', '알림', '대시보드', '권한 관리', '리포트', '모바일 앱', '디자인 토큰', '성능 개선', '데이터 마트', '보안 점검', '파트너 연동', '글로벌 진출', '가격 정책', '고객 여정', '채용 브랜딩', '교육 과정', '운영 자동화', '품질 지표', '실험 플랫폼', '메시지 센터'];
const BULK_SQUAD_TAILS = ['스쿼드', 'TF', '개선 스쿼드'];
const BULK_COLORS = ['#2e90fa', '#7a5af8', '#f79009', '#d444f1', '#6172f3', '#17b26a', '#ee46bc', '#0ba5ec', '#ff692e', '#3ccb7f', '#fac515', '#9b8afb'];
const BULK_STATUS = ['working', 'working', 'working', 'working', 'standby', 'leave'];

/** 묶음 층 한 단(「사업장」) — 스쿼드 판이 사업장 받침 위에 올라선다. 실제 앱(스쿼드 편성 › 한눈에)의 쌓임과 같다 */
export const SQUAD_GROUP_LEVELS_MANY = ['사업장'];
export const SQUAD_GROUPS_MANY = [
  { id: 'g-seoul', level: 0, name: '서울타운', color: '#6172f3', headUserId: null, parentId: null },
  { id: 'g-cheonan', level: 0, name: '천안타운', color: '#17b26a', headUserId: null, parentId: null },
  { id: 'g-yongin', level: 0, name: '용인 물류센터', color: '#fac515', headUserId: null, parentId: null },
];

function buildBulk() {
  let seed = 20261205;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = (list) => list[Math.floor(rnd() * list.length)];

  const baseTeams = [...new Set(SQUAD_PEOPLE.map((p) => p.team))];
  const teams = [...baseTeams];
  for (let i = 0; teams.length < baseTeams.length * 10; i += 1) {
    teams.push(`${BULK_TEAM_HEADS[i % BULK_TEAM_HEADS.length]} ${BULK_TEAM_TAILS[Math.floor(i / BULK_TEAM_HEADS.length) % BULK_TEAM_TAILS.length]}`);
  }

  const people = [...SQUAD_PEOPLE];
  const names = new Set(people.map((p) => p.name));
  for (let i = 0; people.length < SQUAD_PEOPLE.length * 10; i += 1) {
    let name = `${pick(BULK_SURNAMES)}${pick(BULK_GIVEN)}`;
    if (names.has(name)) name = `${name}${i}`;
    names.add(name);
    // 새 팀부터 한 명씩 돌려 채운다 — 빈 팀이 없다
    const team = teams[baseTeams.length + (i % (teams.length - baseTeams.length))];
    people.push(person(`u-bulk-${i}`, name, pick(BULK_TITLES), team, { color: pick(BULK_COLORS), status: pick(BULK_STATUS) }));
  }

  const squads = [...SQUADS];
  const extra = people.slice(SQUAD_PEOPLE.length);
  for (let i = 0; squads.length < SQUADS.length * 10; i += 1) {
    const size = 1 + Math.floor(rnd() * 7);
    const start = Math.floor(rnd() * extra.length);
    const members = Array.from({ length: size }, (_, k) => {
      const u = extra[(start + k * 7) % extra.length];
      // 열에 하나는 캐파를 정하지 않은 사람이다
      return m(u.id, Math.round(100 / size), rnd() < 0.1 ? null : 10 + Math.floor(rnd() * 6) * 10, k === 0 ? 'lead' : 'member');
    });
    const head = BULK_SQUAD_HEADS[i % BULK_SQUAD_HEADS.length];
    const tail = BULK_SQUAD_TAILS[Math.floor(i / BULK_SQUAD_HEADS.length) % BULK_SQUAD_TAILS.length];
    // 넷에 하나는 주 프로젝트가 있다(사업장 수 3 과 서로소라 사업장마다 고루 섞인다) — 무대에서 이름 아래 목표율 막대가 보인다(난수 차례를 건드리지 않게 i 로 정한다)
    const projects = i % 4 === 1
      ? [{ id: `pj-bulk-${i}`, name: `${head} 프로젝트`, status: 'active', progress: (i * 37 + 12) % 101, isPrimary: true, linkedSquads: [{ squadId: `sq-bulk-${i}`, name: `${head} ${tail}` }] }]
      : [];
    squads.push({
      id: `sq-bulk-${i}`, kind: tail === 'TF' ? 'tf' : 'squad', name: `${head} ${tail}`,
      mission: `${head} 과제를 분기 안에 마친다`,
      color: BULK_COLORS[i % BULK_COLORS.length], status: rnd() < 0.8 ? 'active' : 'planned',
      startDate: '2026-08-01', endDate: '2027-02-28',
      members: [...new Map(members.map((x) => [x.userId, x])).values()],
      projects,
      // 일곱에 하나는 어느 사업장에도 묶이지 않은 스쿼드다 — 받침 없이 바닥에 선다
      groupId: i % 7 === 6 ? null : SQUAD_GROUPS_MANY[i % SQUAD_GROUPS_MANY.length].id,
    });
  }
  return { people, squads };
}

const BULK = buildBulk();
export const SQUAD_PEOPLE_MANY = BULK.people;
export const SQUADS_MANY = BULK.squads;
