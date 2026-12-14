import { EvalFeedbackCanvas, EvalFeedbackComposeCanvas, EvalFeedbackHrCanvas } from '../components';
import {
  PERIOD_OPTIONS,
  ME,
  MY_KRS,
  MY_INITIATIVES,
  MY_OKR_GROUPS,
  MY_RECIPIENTS,
  MY_INCOMING,
  myItems,
  TEAM,
  TEAM_MANAGER,
  INBOX,
  THREAD_MEMBERS,
  HR_DASHBOARD,
  HR_DASHBOARD_LARGE,
} from './feedback-data.js';

/**
 * 평가 데모 — 묶음 F 화면 등록부(수시 피드백). 형식은 member.jsx 와 같다.
 * 원본: design-agent `screens/eval/feedback-{me,team,team-inbox,team-thread,admin}.html` (PLAN.md §3-F).
 * 원본의 `?state=` 변형은 상태 knob, 창(`--thread` · `--kr` · `--nudge`)은 창 knob 으로 연다.
 */

const done = () => Promise.resolve();
const opt = (value, label) => ({ value, label });

/** 팀 피드백 세 화면이 같이 쓰는 머리(패널 제목 옆 「민현식 · Engineering Manager」). */
const TEAM_LABELS = { panelMeta: `${TEAM_MANAGER.name} · ${TEAM_MANAGER.title}` };

export const FEEDBACK_VIEWS = {
  'feedback-me': {
    knobs: [
      {
        key: 'fbMe',
        label: '내 피드백',
        options: [
          opt('default', '기본 (읽지 않은 1건 · 동료 요청 1건)'),
          opt('okr-open', '내 OKR 펼침'),
          opt('peer-many', '동료 요청 여러 건'),
          opt('no-unread', '읽지 않은 피드백 없음'),
          opt('past', '과거 기간'),
          opt('empty', 'OKR 없음 (빈 상태)'),
          opt('loading', '불러오는 중'),
          opt('okr-error', 'OKR 불러오기 실패'),
        ],
      },
      {
        key: 'modal_fbMe',
        label: '창',
        options: [opt('default', '없음'), opt('thread', 'KR 스레드 (feedback-me--thread)')],
      },
    ],
    render: ({ k }) => {
      const s = k.fbMe;
      const past = s === 'past';
      const empty = s === 'empty';
      return (
        <EvalFeedbackCanvas
          periodKey={past ? '2026-Q1' : '2026-Q2'}
          periodOptions={PERIOD_OPTIONS}
          isPastPeriod={past}
          onChangePeriod={() => {}}
          krs={empty ? [] : MY_KRS}
          initiatives={empty ? [] : MY_INITIATIVES}
          okrGroups={empty ? [] : MY_OKR_GROUPS}
          okrPanelOpen={s === 'okr-open' ? true : undefined}
          items={empty ? [] : myItems({ unread: s !== 'no-unread' })}
          recipients={MY_RECIPIENTS}
          meName={ME.name}
          meRole={ME.role}
          incomingRequests={empty ? [] : s === 'peer-many' ? MY_INCOMING : MY_INCOMING.slice(0, 1)}
          onSendIncoming={done}
          onReply={done}
          onRequest={done}
          onEditRequest={done}
          onDeleteRequest={done}
          onSummarize={() => Promise.resolve({ summaryText: '대화 요약 예시입니다.' })}
          loading={s === 'loading'}
          blocksFailed={s === 'okr-error' ? 'okr' : null}
          onRetryBlocks={() => {}}
          openTarget={k.modal_fbMe === 'thread' ? { type: 'kr', id: 'kr1' } : null}
        />
      );
    },
  },

  'feedback-team': {
    knobs: [
      {
        key: 'fbTeam',
        label: '팀 피드백',
        options: [opt('default', '기본 (조직별)'), opt('project', '프로젝트별'), opt('empty', '팀원 0명'), opt('loading', '불러오는 중'), opt('error', '불러오기 실패')],
      },
    ],
    render: ({ k, go }) => {
      const s = k.fbTeam;
      return (
        <EvalFeedbackComposeCanvas
          labels={TEAM_LABELS}
          team={s === 'empty' ? { members: [], summary: { requests: 0, noFeedback: 0, overdue: 0, normal: 0 } } : TEAM}
          teamView={s === 'project' ? 'project' : 'org'}
          teamLoading={s === 'loading'}
          teamFailed={s === 'error'}
          onRetryList={() => {}}
          onSelectMember={() => go('feedback-team-thread')}
        />
      );
    },
  },

  'feedback-team-inbox': {
    knobs: [
      {
        key: 'fbInbox',
        label: '받은 요청',
        options: [opt('default', '기본'), opt('empty', '요청 없음'), opt('loading', '불러오는 중'), opt('error', '불러오기 실패')],
      },
    ],
    render: ({ k, go }) => {
      const s = k.fbInbox;
      return (
        <EvalFeedbackComposeCanvas
          labels={TEAM_LABELS}
          tab="requests"
          requests={s === 'empty' ? [] : INBOX}
          requestsLoading={s === 'loading'}
          requestsFailed={s === 'error'}
          onRetryList={() => {}}
          onOpenRequest={() => go('feedback-team-thread')}
        />
      );
    },
  },

  'feedback-team-thread': {
    knobs: [
      {
        key: 'fbThread',
        label: '팀원 스레드',
        options: [
          opt('default', '기본 (박지호 · 받은 요청 1건)'),
          opt('m2', '최현우 (받은 요청 2건)'),
          opt('context-open', '컨텍스트 펼침'),
          opt('no-requests', '받은 요청 없음'),
          opt('past', '과거 기간'),
          opt('no-okr', 'OKR 컨텍스트 없음'),
        ],
      },
      {
        key: 'modal_fbThread',
        label: '창',
        options: [opt('default', '없음'), opt('kr', 'KR 스레드 (feedback-team-thread--kr)')],
      },
    ],
    render: ({ k, go }) => {
      const s = k.fbThread;
      const d = THREAD_MEMBERS[s === 'm2' ? 'm2' : 'm1'];
      const past = s === 'past';
      const noOkr = s === 'no-okr';
      const items = s === 'no-requests' ? d.items.filter((i) => i.itemType !== 'request') : d.items;
      return (
        <EvalFeedbackComposeCanvas
          labels={TEAM_LABELS}
          selectedMember={d.member}
          thread={{ items, periodKey: past ? '2026-Q1' : '2026-Q2', periodOptions: PERIOD_OPTIONS, isPastPeriod: past }}
          krs={noOkr ? [] : d.krs}
          initiatives={noOkr ? [] : d.initiatives}
          okrGroups={noOkr ? [] : d.okrGroups}
          okrPanelOpen={s === 'context-open' ? true : undefined}
          snippets={d.snippets}
          onBack={() => go('feedback-team')}
          onChangePeriod={() => {}}
          onSendFeedback={done}
          onAiDraft={() => Promise.resolve({ draft: 'AI 추천 초안 예시입니다.' })}
          aiDraftDisabled={noOkr}
          onSummarize={() => Promise.resolve({ summaryText: '대화 요약 예시입니다.' })}
          onUpdateFeedback={done}
          onDeleteFeedback={done}
          openTarget={k.modal_fbThread === 'kr' ? { type: 'kr', id: d.krs[0].id } : null}
        />
      );
    },
  },

  'feedback-admin': {
    knobs: [
      {
        key: 'fbAdmin',
        label: '피드백 관리',
        options: [
          opt('default', '기본'),
          opt('large', '큰 조직 (필요 120명 · 팀 56개)'),
          opt('no-manager', '매니저 없음 행'),
          opt('reply-rate-none', '답변 완료율 없음'),
          opt('empty', '섹션별 빈 상태'),
          opt('no-data', '전체 멤버 0명'),
          opt('loading', '불러오는 중'),
          opt('error', '불러오기 실패'),
        ],
      },
      {
        key: 'modal_fbAdmin',
        label: '창',
        options: [
          opt('default', '없음'),
          opt('request', '알림 발송 — 매니저 알림 (feedback-admin--nudge)'),
          opt('encourage', '알림 발송 — 독려 알림'),
          opt('list-atRisk', '전체 보기 — 피드백 필요 멤버'),
          opt('list-teams', '전체 보기 — 팀별 커버리지'),
          opt('list-managers', '전체 보기 — 매니저별 활동'),
        ],
      },
    ],
    render: ({ k }) => {
      const s = k.fbAdmin;
      const D = HR_DASHBOARD;
      const dashboard =
        s === 'empty'
          ? { ...D, teams: [], atRisk: [], managerActivity: [] }
          : s === 'no-data'
            ? { asOf: D.asOf, kpi: { total: 0, covered: 0, coveragePct: null, avgInterval: null, reactionRate: null }, teams: [], atRisk: [], managerActivity: [] }
            : s === 'reply-rate-none'
              ? { ...D, kpi: { ...D.kpi, reactionRate: null } }
              : s === 'large'
                ? HR_DASHBOARD_LARGE
                : s === 'no-manager'
                  ? { ...D, atRisk: D.atRisk.map((m) => (m.id === 'a4' ? { ...m, managerId: null, managerName: null } : m)) }
                  : D;
      const all = (v) => ({ kpi: v, teams: v, atRisk: v, managerActivity: v });
      const modal = k.modal_fbAdmin;
      const a = D.atRisk[0];
      const m = D.managerActivity[3];
      return (
        <EvalFeedbackHrCanvas
          dashboard={dashboard}
          sectionStatus={s === 'loading' ? all('loading') : s === 'error' ? all('error') : undefined}
          onRetrySection={() => {}}
          channels={{ collab: true, email: true }}
          onNudge={() => Promise.resolve({ sent: true })}
          onExport={done}
          initialList={typeof modal === 'string' && modal.startsWith('list-') ? modal.slice(5) : null}
          initialNudge={
            modal === 'request'
              ? { type: 'request', targetManagerId: a.managerId, targetManagerName: a.managerName, memberId: a.id, memberName: a.name }
              : modal === 'encourage'
                ? { type: 'encourage', targetManagerId: m.id, targetManagerName: m.name, memberId: null, memberName: null }
                : null
          }
        />
      );
    },
  },
};
