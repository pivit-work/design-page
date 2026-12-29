import { useId, useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Icon from '../shared/Icon.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import Tabs from '../shared/Tabs.jsx';
import popoverPlacement from '../shared/popoverPlacement.js';
import { DatePickerPopover, DATEPICKER_HEIGHT, TIME_SLOTS, formatTime } from './AddOneOnOneModal.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { recordDay } from '../shared/displayDay.js';

/* 시간 메뉴 높이 — .ono-add-modal-menu 의 max-height(256) + 테두리 */
const TIME_MENU_HEIGHT = 258;

/**
 * OneOnOneDetailModal — 완료된 1on1 상세(열람모드) 모달.
 * Figma 17413:26357(요약) / 26611(액션 아이템) / 26771(대화 분석) / 26956(피드백).
 *
 * 650px 모달, 헤더(멤버 × 매니저 + DONE 배지 + '열람모드') → 30px 디스플레이 탭 4개
 * → 탭별 본문 → 공통 '다음 회의 일정 등록' 폼(날짜/시간/알림/캘린더 연동).
 *
 * detail 데이터는 전부 props(호스트/데모 소유). 탭·AI 요약 접기·일정 폼 입력만
 * UI 상태로 여기서 관리하고, onScheduleNext(payload) 로 등록을 위임한다.
 * payload = { date, time(화면 글자), time24('HH:MM'), remind } — 저장은 time24 를 읽는다.
 *
 * 실데이터를 받는 호스트(pivit-work)를 위한 자리 (PW-786):
 *  - labels / locale: 고정 문구 번역과 날짜·시간 형식. 안 넘긴 키는 한국어 기본값.
 *    숫자가 끼는 문구(`actionsDone`·`speakManager` 등)는 함수다.
 *  - 비어 있는 값: 요약·결정사항·재점검·액션·발화 비율·분위기·피드백 중 없는 것은
 *    그 블록만 빼거나 탭에 빈 안내를 띄운다. 가짜 0% 를 그리지 않는다.
 *  - calendarConnected: false 면 「Google Calendar 연동 중」 줄을 그리지 않는다.
 *  - showRemind: false 면 「전날 오전 9시 미리 알림」 체크를 그리지 않는다 — 그 알림을
 *    실제로 보내는 기능이 없는 호스트가 «눌러도 아무 일 없는» 칸을 보이지 않게.
 *  - renderAvatar(person): 호스트 앱 아바타(이니셜 폴백 등). 미지정 시 avatar URL.
 *  - scheduling: true 면 [일정 등록] 을 잠근다(중복 제출 방지).
 *  - recordingPlayer: 그 회차의 **녹음 재생기** 노드 (Figma 17413:26357 · 17693:23149).
 *    AI 미팅 요약 카드 «안» 첫 행, 요약 글 바로 위에 그린다 — 원음은 요약의 근거라
 *    요약보다 앞에 온다(DoneOneOnOneView 의 SummaryCard 와 같은 자리). 소리를 어떻게
 *    여는지는 호스트가 안다 — 공용 `RecordingPlayerRow` 에 `<audio>` 와 재생 상태를
 *    넣어 완성한 노드를 넘긴다. 안 넘기면 그 행 자체를 그리지 않고, 「녹음이 없습니다」
 *    류의 안내도 두지 않는다 — 녹음이 있다는 사실이 새지 않게(§9-B INV-P5).
 *  - detail.dateLabel: 머리의 회차 날짜 글자(호스트가 시간대·언어로 만든다). 없으면 그리지 않는다.
 *  - onOpenPastMeetings: 탭 줄 오른쪽 끝 [지난 회의] (PW-3069 · policy §10.9.2). 그 팀원의 지난 1on1
 *    리스트로 가는 길이다 — 창을 닫고 어디로 갈지는 호스트가 정한다. 모양은 대시보드 카드 보조 버튼
 *    `.ono-member-btn` 그대로(기획 «종전 카드 보조 버튼 그대로»). 안 넘기면 버튼을 그리지 않는다.
 *    🔴 접기(fold) 와 무관하게 항상 보인다 — 접는 것은 요약 «글» 이다.
 *
 * 창은 공용 창 틀(ModalShell), 네 탭은 공용 Tabs 로 그린다 (PW-836). 틀의 제목 자리에는
 * 멤버 × 매니저를, 설명 자리에는 상태 배지·「열람모드」를 둔다. [일정 등록] 이 본문 안에
 * 있어 틀의 취소/확인 푸터는 그리지 않는다. Esc·막 클릭·닫기 X 는 onClose 다.
 */
export const DETAIL_DEFAULT_LABELS = {
  viewMode: '열람모드',
  close: '닫기',
  tabSummary: '요약',
  tabActions: '액션 아이템',
  tabAnalysis: '대화 분석',
  tabFeedback: '피드백',
  pastMeetings: '지난 회의',
  aiSummary: 'AI 미팅 요약',
  fold: '접기',
  unfold: '펼치기',
  decisions: '주요 결정사항',
  recheck: '재점검 필요',
  figures: '말한 숫자',
  summaryEmpty: '이 회차에는 AI 미팅 요약이 없습니다.',
  actionsDone: (done, total) => `${done}/${total} 완료`,
  actionsEmpty: '이 회차에 나온 액션 아이템이 없습니다.',
  aiTag: 'AI',
  speakRatio: '발화 비율',
  speakManager: (pct) => `매니저 ${pct}%`,
  speakMember: (pct) => `멤버 ${pct}%`,
  mood: '대화분위기',
  moodPositive: (pct) => `긍정 ${pct}%`,
  moodNeutral: (pct) => `중립 ${pct}%`,
  moodNegative: (pct) => `부정 ${pct}%`,
  analysisEmpty: '이 회차에는 대화 분석 결과가 없습니다.',
  managerFeedback: '매니저 피드백',
  strength: '강점',
  growth: '성장 영역 (SBI)',
  feedbackEmpty: '이 회차에 작성된 매니저 피드백이 없습니다.',
  scheduleTitle: '다음 회의 일정 등록',
  date: '날짜',
  time: '시간',
  datePlaceholder: '연도. 월. 일.',
  remind: '전날 오전 9시 미리 알림 추가',
  calendarConnected: 'Google Calendar 연동 중',
  scheduleSubmit: '일정 등록',
  scheduleHint: '날짜를 먼저 선택하세요',
  prevMonth: '이전 달',
  nextMonth: '다음 달',
};

const asList = (v) => (Array.isArray(v) ? v.filter(Boolean) : v ? [v] : []);

function Person({ person, renderAvatar }) {
  return (
    <span className="ood-person">
      {renderAvatar ? renderAvatar(person) : person.avatar && <img src={person.avatar} alt="" draggable={false} />}
      <b>{person.name}</b>
    </span>
  );
}

export default function OneOnOneDetailModal({
  detail,
  icons,
  baseUrl = '',
  onClose,
  onScheduleNext,
  locale = 'ko',
  labels,
  calendarConnected = true,
  showRemind = true,
  renderAvatar,
  scheduling = false,
  recordingPlayer = null,
  onOpenPastMeetings,
}) {
  const L = { ...DETAIL_DEFAULT_LABELS, ...(labels || {}) };
  const [tab, setTab] = useState('summary');
  const [summaryOpen, setSummaryOpen] = useState(true);
  // 날짜/시간 UI 는 일정 추가 모달(AddOneOnOneModal)과 동일한 picker/dropdown 을 공유한다.
  // 시간은 로케일 무관 'HH:MM' 으로 들고, 화면 글자만 formatTime 으로 만든다.
  const [date, setDate] = useState(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [time, setTime] = useState('10:00');
  const [timeOpen, setTimeOpen] = useState(false);
  // 일정 폼은 모달 바닥에 있어 아래로 펴면 본문 스크롤 영역 밖으로 잘린다 — 여는 순간 자리를 재서 위/아래를 정한다.
  const [datePlacement, setDatePlacement] = useState('down');
  const [timePlacement, setTimePlacement] = useState('down');
  const [remind, setRemind] = useState(true);
  const remindLabelId = useId();
  const closePopovers = () => { setDateOpen(false); setTimeOpen(false); };
  const dateLabel = date
    ? recordDay(date, {
      locale,
      en: () => new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' }).format(date),
    })
    : L.datePlaceholder;

  if (!detail) return null;
  const tabs = [
    { value: 'summary', label: L.tabSummary, testId: 'ood-tab-summary' },
    { value: 'actions', label: L.tabActions, testId: 'ood-tab-actions' },
    { value: 'analysis', label: L.tabAnalysis, testId: 'ood-tab-analysis' },
    { value: 'feedback', label: L.tabFeedback, testId: 'ood-tab-feedback' },
  ];
  const summaryText = detail.summary?.text;
  const decisions = asList(detail.summary?.decisions);
  const recheck = asList(detail.summary?.recheck);
  // «말한 숫자»(PW-3738 · policy §6.2-C) — 요약 글 바로 아래. 숫자가 없으면 블록을 그리지 않는다.
  const figures = asList(detail.summary?.figures);
  const hasSummary = !!summaryText || decisions.length > 0 || recheck.length > 0;
  const actions = detail.actions ?? [];
  const doneCount = actions.filter((a) => a.done).length;
  const speaking = detail.analysis?.speaking ?? null;
  const mood = detail.analysis?.mood ?? null;
  const feedback = detail.feedback ?? null;
  const hasFeedback = !!(feedback?.strength || feedback?.growth);

  return (
    <ModalShell
      title={
        <span className="ood-head-who">
          <Person person={detail.member} renderAvatar={renderAvatar} />
          <Icon src={icons.xClose} size={16} color="var(--text-tertiary)" baseUrl={baseUrl} />
          <Person person={detail.manager} renderAvatar={renderAvatar} />
        </span>
      }
      description={
        <span className="ood-head-meta">
          {/* 단계 이름은 화면이 한글로 넘긴다 — 없으면 딱지를 그리지 않는다 (PW-2937 · policy §3.4).
              예전 기본값 'DONE' 은 영어 코드값을 그대로 내보냈다. */}
          {/* 회차 날짜 — 호스트가 사용자 시간대로 만든 글자 (PW-3069 · policy §10.9.2 «머리: 팀원 × 매니저 · 회차 날짜 · 완료 · 열람모드»).
              안 넘기면 그리지 않는다. 글씨는 옆 «열람모드»와 같은 보조 글자. */}
          {detail.dateLabel ? <span className="ood-mode" data-testid="ood-date">{detail.dateLabel}</span> : null}
          {detail.status ? <StatusBadge className="ood-done-badge">{detail.status}</StatusBadge> : null}
          <span className="ood-mode">{L.viewMode}</span>
        </span>
      }
      titleId="ood-title"
      closeLabel={L.close}
      onClose={() => onClose?.()}
      footer={null}
      zIndex={1000}
      className="ood-shell"
      testId="ood-modal"
    >
      {/* 안쪽 아무 데나 누르면 열린 날짜·시간 고르기를 닫는다(종전 그대로). */}
      <div className="ood-shell-inner" onClick={closePopovers}>
        <div className="tl-tabs-row">
          <Tabs items={tabs} value={tab} onChange={setTab} />
          {onOpenPastMeetings && (
            <button
              type="button"
              className="ono-member-btn"
              data-testid="ood-past-meetings"
              onClick={() => onOpenPastMeetings()}
            >
              {L.pastMeetings}
            </button>
          )}
        </div>

        {tab === 'summary' && (
          <div className="ood-ai-card">
            <div className="ood-ai-head">
              <span className="ood-ai-label">
                <Icon src={icons.aiChat} size={14} color="var(--utility-purple-500)" baseUrl={baseUrl} />
                <span>{L.aiSummary}</span>
              </span>
              {hasSummary && (
                <button type="button" className="ood-ai-fold" onClick={() => setSummaryOpen((v) => !v)}>
                  {summaryOpen ? L.fold : L.unfold}
                </button>
              )}
            </div>
            {recordingPlayer}
            {!hasSummary && (
              <div className="ood-ai-block">
                <p className="ood-ai-text">{L.summaryEmpty}</p>
              </div>
            )}
            {hasSummary && summaryOpen && (
              <>
                {summaryText && (
                  <div className="ood-ai-block">
                    <p className="ood-ai-text ood-ai-summary">{summaryText}</p>
                  </div>
                )}
                {summaryText && figures.length > 0 && (
                  <div className="ood-ai-block" data-testid="ood-figures">
                    <p className="ood-ai-block-title">{L.figures}</p>
                    <ul className="ood-ai-list">
                      {figures.map((f, i) => <li key={`${f.value}-${i}`}>{f.value}: {f.meaning}</li>)}
                    </ul>
                  </div>
                )}
                {/* 결정사항·재점검은 한 묶음(간격 8) — 요약 글과는 20 떨어진다 (Figma 17413:26499) */}
                {(decisions.length > 0 || recheck.length > 0) && (
                  <div className="ood-ai-group">
                    {decisions.length > 0 && (
                      <div className="ood-ai-block">
                        <p className="ood-ai-block-title">{L.decisions}</p>
                        <ul className="ood-ai-list">
                          {decisions.map((d, i) => <li key={i}>{d}</li>)}
                        </ul>
                      </div>
                    )}
                    {recheck.length > 0 && (
                      <div className="ood-ai-block">
                        <p className="ood-ai-block-title">{L.recheck}</p>
                        {recheck.map((r, i) => <p className="ood-ai-text" key={i}>{r}</p>)}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'actions' && (
          <div className="ood-actions">
            {actions.length === 0 && <p className="ood-actions-count">{L.actionsEmpty}</p>}
            {actions.length > 0 && <p className="ood-actions-count">{L.actionsDone(doneCount, actions.length)}</p>}
            {/* 시안 데이터에 동일 문구 항목이 중복 등장한다 — 위치 기반 키. */}
            {actions.map((action, i) => (
              <div className="ood-action-row" key={i}>
                <span className={`ood-action-check${action.done ? ' is-done' : ''}`}>
                  {action.done && (
                    <Icon src={icons.check} size={14} color="var(--text-white)" baseUrl={baseUrl} />
                  )}
                </span>
                <span className={`ood-action-title${action.done ? ' is-done' : ''}`}>{action.title}</span>
                <span className="ood-action-meta">{action.owner}</span>
                <span className="ood-action-meta">{action.date}</span>
                {action.ai !== false && (
                  <span className="ood-action-ai">
                    <Icon src={icons.aiChat} size={14} color="var(--utility-purple-500)" baseUrl={baseUrl} />
                    <span>{L.aiTag}</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'analysis' && (
          <>
            {!speaking && !mood && (
              <div className="ood-analysis">
                <p className="ood-analysis-note">{L.analysisEmpty}</p>
              </div>
            )}
            {speaking && (
              <div className="ood-analysis">
                <p className="ood-section-title">{L.speakRatio}</p>
                <div className="ood-speak-row">
                  <div className="ood-speak-col">
                    <p className="ood-bar-label">{L.speakManager(speaking.manager)}</p>
                    <div className="ood-bar"><i className="is-blue" style={{ width: `${speaking.manager}%` }} /></div>
                  </div>
                  <div className="ood-speak-col">
                    <p className="ood-bar-label">{L.speakMember(speaking.member)}</p>
                    <div className="ood-bar"><i className="is-green" style={{ width: `${speaking.member}%` }} /></div>
                  </div>
                </div>
                {detail.analysis?.note && <p className="ood-analysis-note">{detail.analysis.note}</p>}
              </div>
            )}
            {mood && (
              <div className="ood-analysis">
                <p className="ood-section-title">{L.mood}</p>
                {speaking && <p className="ood-bar-label">{L.speakManager(speaking.manager)}</p>}
                <div className="ood-mood-bar">
                  <i className="is-green" style={{ width: `${mood.positive}%` }} />
                  <i className="is-blue" style={{ width: `${mood.neutral}%` }} />
                  <i className="is-red" style={{ width: `${mood.negative}%` }} />
                </div>
                <div className="ood-mood-legend">
                  <span><i className="is-green" /> {L.moodPositive(mood.positive)}</span>
                  <span><i className="is-blue" /> {L.moodNeutral(mood.neutral)}</span>
                  <span><i className="is-red" /> {L.moodNegative(mood.negative)}</span>
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'feedback' && (
          <div className="ood-feedback">
            <div className="ood-feedback-head">
              <p className="ood-section-title is-primary">{L.managerFeedback}</p>
              {hasFeedback && feedback.visibility && <StatusBadge className="ood-tag">{feedback.visibility}</StatusBadge>}
            </div>
            {!hasFeedback && <p className="ood-analysis-note">{L.feedbackEmpty}</p>}
            {feedback?.strength && (
              <div className="ood-feedback-card is-strength">
                <p className="ood-feedback-label">{L.strength}</p>
                <p className="ood-feedback-text">{feedback.strength}</p>
              </div>
            )}
            {feedback?.growth && (
              <div className="ood-feedback-card is-growth">
                <p className="ood-feedback-label">{L.growth}</p>
                <p className="ood-feedback-text">{feedback.growth}</p>
              </div>
            )}
          </div>
        )}

        <div className="ood-schedule">
          <p className="ood-section-title">{L.scheduleTitle}</p>
          <div className="ood-schedule-fields">
            <div className="ood-field ood-field-date">
              <p className="ood-field-label">{L.date}</p>
              <div className="ono-add-modal-popover-wrap" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="ono-add-modal-input ono-add-modal-input-with-icon"
                  onClick={(e) => {
                    setDatePlacement(popoverPlacement(e.currentTarget, DATEPICKER_HEIGHT));
                    setDateOpen((v) => !v);
                    setTimeOpen(false);
                  }}
                >
                  <Icon src={icons.calendar} size={20} color="var(--text-secondary)" baseUrl={baseUrl} />
                  <span className="ono-add-modal-input-text">{dateLabel}</span>
                </button>
                {dateOpen && (
                  <DatePickerPopover
                    value={date}
                    locale={locale}
                    labels={L}
                    placement={datePlacement}
                    onChange={(d) => { setDate(d); setDateOpen(false); }}
                  />
                )}
              </div>
            </div>
            <div className="ood-field">
              <p className="ood-field-label">{L.time}</p>
              <div className="ono-add-modal-popover-wrap" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="ono-add-modal-input"
                  onClick={(e) => {
                    setTimePlacement(popoverPlacement(e.currentTarget, TIME_MENU_HEIGHT));
                    setTimeOpen((v) => !v);
                    setDateOpen(false);
                  }}
                >
                  <span className="ono-add-modal-input-text">{formatTime(time)}</span>
                  <Icon src={icons.chevronDown} size={20} color="var(--text-secondary)" baseUrl={baseUrl} />
                </button>
                {timeOpen && (
                  <div className={`ono-add-modal-menu ono-add-modal-menu-time${timePlacement === 'up' ? ' is-up' : ''}`}>
                    {TIME_SLOTS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`ono-add-modal-menu-item ${t === time ? 'is-selected' : ''}`}
                        onClick={() => { setTime(t); setTimeOpen(false); }}
                      >
                        {formatTime(t)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          {showRemind && (
            // 줄 전체(글자 포함)를 누르면 켜고 끈다 — 체크칸이 <input> 이 아니라 <label> 로는 이어지지 않아
            // 줄이 직접 받고, 화면 읽기 프로그램은 aria-labelledby 로 글자를 칸 이름으로 읽는다 (PW-3897).
            // 모양은 .ood-remind(inline-flex · 손가락 커서)가 정해 태그만 바꿨다.
            <div className="ood-remind" onClick={() => setRemind((v) => !v)}>
              <span
                className={`ood-remind-check${remind ? ' is-on' : ''}`}
                role="checkbox"
                aria-checked={remind}
                aria-labelledby={remindLabelId}
                tabIndex={0}
                onKeyDown={(e) => { if (isEnterKey(e) || e.key === ' ') setRemind((v) => !v); }}
              >
                {remind && <Icon src={icons.check} size={12} color="var(--text-white)" baseUrl={baseUrl} />}
              </span>
              <span id={remindLabelId} className="ood-remind-label">{L.remind}</span>
            </div>
          )}
          {calendarConnected && (
            <div className="ood-calendar-row">
              <Icon src={icons.calendar} size={14} color="var(--text-secondary)" baseUrl={baseUrl} />
              <span>{L.calendarConnected}</span>
              <svg className="ood-calendar-ok" viewBox="0 0 14 14" width="14" height="14" aria-hidden>
                <circle cx="7" cy="7" r="7" fill="var(--fg-success-secondary)" />
                <path d="M4 7.2 6.2 9.4 10 5.2" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )}
          {date ? (
            <button
              type="button"
              className="ood-schedule-btn"
              disabled={scheduling}
              onClick={() => onScheduleNext?.({
                date,
                time: formatTime(time),
                time24: time,
                remind: showRemind && remind,
              })}
            >
              {L.scheduleSubmit}
            </button>
          ) : (
            <p className="ood-schedule-hint">{L.scheduleHint}</p>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
