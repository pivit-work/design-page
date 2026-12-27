import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import StatusBadge from '../shared/StatusBadge.jsx';
import Icon from '../shared/Icon.jsx';
import Stack from '../shared/Stack.jsx';
import assetUrl from '../shared/assetUrl.js';

/**
 * TimelineWeeklyView — "Weekly" 탭 AI 주간 리포트 뷰.
 * Figma "timeline_gant_week" (16636:73372, 16639:77164).
 *
 * 데이터는 props 로만 들어온다. design-page 의 "내부 fallback 없음" 패턴.
 *  - `report === null` → 빈 상태 (지금 생성하기 버튼)
 *  - `report` 가 있으면 전체 리포트 렌더 + 진입 애니메이션
 *  - `periodTab` 은 controlled — 부모가 주차 전환 시 새 report 를 fetch.
 *
 * 데모용 형태의 샘플 데이터는 `./weekly-demo-data.js` 의 DEMO_WEEKLY_REPORT 참조.
 *
 * `report.translate` `{ action, notice }` — AI 글 [번역] (pivit-work PW-4033 · screen-i18n-ai-translate.policy §2).
 * `action` 은 제목 줄 오른쪽 끝, `notice`(원문 바뀜 · 실패 · 한도 줄)는 머리 맨 아래(요약 바로 위)에 선다. 번역문은 앱이
 * `report` 의 글을 바꿔 넘긴다. 주지 않으면 종전 그대로다.
 */

// 차트 y 도메인의 기준선. 디자인 시안이 상정한 범위이고, 데이터가 이 안에 있으면
// 종전과 동일한 모양으로 그려진다.
const CHART_BASE_MIN = 7;
const CHART_BASE_MAX = 9;

// 차트 SVG path 생성 (헬스 점수 → y 좌표 변환).
//
// y 도메인은 기준선 7.0~9.0 을 쓰되, 데이터가 그 밖으로 나가면 나간 만큼만 넓힌다.
// 헬스는 1~10 점이라 고정 7~9 스케일에서는 6점만 되어도 y 가 뷰박스(H) 를 넘어
// 차트 밖에 그려졌다 — SVG 에 클리핑이 없어 x축 라벨과 옆 섹션까지 침범했다.
// 데이터가 7~9 안이면 (v-7)/2 와 결과가 같아 기존 리포트는 픽셀 단위로 동일하다.
const buildChartPath = (healthData) => {
  const W = 300, H = 120, PAD_X = 20, PAD_Y = 16;
  const N = healthData.length;
  if (!N) return { points: [], line: '', area: '', W, H, PAD_X };
  // 기준선을 항상 포함하므로 span >= 2 — 0 나눗셈이 생기지 않는다.
  const min = Math.min(CHART_BASE_MIN, ...healthData);
  const max = Math.max(CHART_BASE_MAX, ...healthData);
  const span = max - min;
  const points = healthData.map((v, i) => {
    const x = PAD_X + (N === 1 ? 0 : (i / (N - 1)) * (W - PAD_X * 2));
    const y = PAD_Y + (1 - (v - min) / span) * (H - PAD_Y * 2);
    return [x, y];
  });
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]},${p[1]}`).join(' ');
  const area = line + ` L ${points[points.length - 1][0]},${H} L ${points[0][0]},${H} Z`;
  return { points, line, area, W, H, PAD_X };
};

const DEFAULT_LABELS = {
  infoBanner: 'AI가 이번 주 스니핏, 헬스체크, OKR 변화를 분석해 자동으로 요약합니다. 매주 금요일 자동 생성되며, 언제든 직접 생성할 수 있습니다.',
  emptyLine1: '아직 이번 주 리포트 자동 생성 전이에요.',
  emptyLine2: '지금 생성을 원하시면 아래 버튼을 클릭하시면 됩니다.',
  generateNow: '지금 생성하기',
  title: 'AI 주간 리포트',
  snippetCount: (n) => `스니핏 ${n}개`,
  activeDays: (n) => `활동일 ${n}일`,
  health: '헬스체크',
  healthChart: '헬스체크 차트',
  weekAverage: '주 평균',
  topTags: '주요 태그',
  previousWeek: (pct) => `지난 주 ${pct}%`,
  contributions: '주요 기여',
  blockers: '블로커',
  unresolved: (n) => `${n}개 미해결`,
  nextFocus: '다음 주 포커스',
  aiSuggested: '(AI 제안)',
  viewHistory: '지난 히스토리 보기',
  tagText: (name) => name,
};

/**
 * 주간 리포트의 요일별 기록 · 헬스체크 · 주요 태그 — `TimelineWeeklyView` 의 줄을 태그 · 클래스 그대로 꺼냈다.
 * 개인 리포트(pivit-work PW-4286)가 절의 순서를 달리해 같은 조각을 쓴다.
 */

const plain = (name) => name;

/** entries [{ day, date, health, krTitle, desc, highlight, cards: [{ type, title }], tags }] */
export function WeeklyDayEntries({ entries, tagText = plain, baseUrl }) {
  return (
    <>
        {(entries ?? []).map((e) => (
            <div key={`${e.day}-${e.date}`} className="tl-weekly-entry">
              <div className="tl-weekly-entry-head">
                <span className="tl-weekly-entry-day">{e.day}</span>
                <span className="tl-weekly-entry-date">{e.date}</span>
                <span className="tl-weekly-meta-sep">·</span>
                <span className="tl-weekly-entry-health">
                  <img src={assetUrl(baseUrl, 'icons-solid/health-icon-01.svg')} width={20} height={20} alt="" aria-hidden="true" />
                  {e.health}
                </span>
                {e.krTitle && (
                  <div className="tl-weekly-entry-kr">
                    <span className="tl-weekly-kr-badge">KR</span>
                    <span>{e.krTitle}</span>
                  </div>
                )}
              </div>
              {e.desc && <p className="tl-weekly-entry-desc">{e.desc}</p>}
              {e.highlight && <blockquote className="tl-weekly-entry-highlight">{e.highlight}</blockquote>}
              {e.cards?.length > 0 && (
                <div className="tl-weekly-entry-cards">
                  {e.cards.map((c, i) => (
                    <div key={i} className={`tl-weekly-entry-card is-${c.type}`}>
                      <span className="tl-weekly-entry-card-icon" aria-hidden="true">
                        {c.type === 'good' ? (
                          <Icon src="/icons/annotation-heart.svg" size={16} color="var(--colors-foreground-fgSuccessPrimary, #079455)" baseUrl={baseUrl} />
                        ) : (
                          <Icon src="/icons/alert-triangle.svg" size={16} color="var(--colors-foreground-fgErrorPrimary, #d92d20)" baseUrl={baseUrl} />
                        )}
                      </span>
                      {c.title}
                    </div>
                  ))}
                </div>
              )}
              {e.tags?.length > 0 && (
                <div className="tl-weekly-entry-tags">
                  {e.tags.map((t) => (
                    <StatusBadge key={t} className="tl-weekly-entry-tag">#{tagText(t)}</StatusBadge>
                  ))}
                </div>
              )}
            </div>
        ))}
    </>
  );
}

/** labels { health, weekAverage, healthChart, topTags } */
export function WeeklyHealthTags({ healthData, average = '', weekDays, tagCounts, labels, tagText = plain }) {
  const chart = buildChartPath(healthData ?? []);
  return (
        <section className="tl-weekly-section">
          <div className="tl-weekly-two-col">
            <div className="tl-weekly-chart-wrap">
              <div className="tl-weekly-chart-head">
                <div className="tl-weekly-section-title">{labels.health}</div>
                <div className="tl-weekly-chart-avg">
                  <strong>{average}</strong> {labels.weekAverage}
                </div>
              </div>
              <div className="tl-weekly-chart-area" aria-label={labels.healthChart}>
                {chart && chart.points.length > 0 && (
                  <svg viewBox={`0 0 ${chart.W} ${chart.H}`} preserveAspectRatio="none">
                    <defs>
                      {/* Figma: Linear 세로 그라디언트 — 0% green 100, 49% blue 40, 100% red 0 */}
                      <linearGradient id="healthGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#75E86B" stopOpacity="1" />
                        <stop offset="49%" stopColor="#90B0FA" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#F96363" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="healthLineGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#75E86B" />
                        <stop offset="49%" stopColor="#90B0FA" />
                        <stop offset="100%" stopColor="#F96363" />
                      </linearGradient>
                    </defs>
                    <path d={chart.area} fill="url(#healthGrad)" />
                    <path
                      d={chart.line}
                      fill="none"
                      stroke="url(#healthLineGrad)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {chart.points.map((p, i) => {
                      const ratio = (p[1] - 16) / (chart.H - 32);
                      const color = ratio < 0.49 ? '#75E86B' : ratio < 0.85 ? '#90B0FA' : '#F96363';
                      return <circle key={i} cx={p[0]} cy={p[1]} r="3" fill={color} />;
                    })}
                  </svg>
                )}
              </div>
              <div className="tl-weekly-chart-xlabels">
                {(weekDays ?? []).map((d, i) => (<span key={`${d}-${i}`}>{d}</span>))}
              </div>
            </div>
            <div className="tl-weekly-tag-stats">
              <div className="tl-weekly-section-title">{labels.topTags}</div>
              <ul className="tl-weekly-tag-list">
                {(tagCounts ?? []).map((t, i) => {
                  const max = tagCounts[0]?.count || 1;
                  return (
                    // label 은 표시용일 뿐 unique 보장이 없으므로 index 를 함께 키로 쓴다.
                    <li key={`${t.label}-${i}`} className="tl-weekly-tag-row">
                      <span className="tl-weekly-tag-name">#{tagText(t.label)}</span>
                      <span className="tl-weekly-tag-track">
                        <span style={{ width: `${(t.count / max) * 100}%` }} />
                      </span>
                      <span className="tl-weekly-tag-count">{t.count}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
  );
}

export default function TimelineWeeklyView({
  baseUrl,
  // Report data — null 이면 빈 상태(생성 전), 객체면 전체 리포트 렌더.
  // shape: weekly-demo-data.js 의 DEMO_WEEKLY_REPORT 참조.
  report,
  // 생성 중 로딩 (버튼 비활성화). report 가 도착하면 자연스럽게 빈 상태 → 리포트로 전환.
  isGenerating = false,
  // 생성 중 문구 — 소비처가 i18n 문구를 넘긴다 (PW-1385). 안 넘기면 시안 그대로.
  generatingLabel = 'Generating...',
  onGenerate,
  onViewHistory,
  // AI 안내 배너 노출 여부. 리포트 디테일 뷰에서는 false (상위에서 안 띄움).
  showInfoBanner = true,
  // «OKR 달성도 변화» 절 제목 — 회사가 정한 목표 체계 이름이 들어가게 소비처가 i18n 문구를 넘긴다 (PW-2587). 안 넘기면 시안 그대로.
  okrChangesLabel = 'OKR 달성도 변화',
  // «블로커» 상자에 올릴 것이 없을 때 상자 안 한 줄 (pivit-work PW-3029 · timeline 정책서 §17.3). 소비처가 i18n 문구를 넘긴다.
  blockersEmptyLabel = '이번 주 막힌 일이 없습니다.',
  // 그 밖의 문구 — 소비처가 i18n 문구를 넘긴다 (pivit-work PW-3926). 안 넘기면 시안 그대로.
  labels,
}) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const cardInnerRef = useRef(null);
  const prevReportIdRef = useRef(null);

  // 빈 상태 → 리포트 로드 시점에서만 자식 요소들을 순차 페이드인.
  // 이미 렌더된 상태에서 report 객체만 바뀌어도 재실행되면 어색하므로
  // generatedAt 으로 신규 리포트 도착 여부를 판정.
  useEffect(() => {
    if (!report) {
      prevReportIdRef.current = null;
      return;
    }
    const id = report.generatedAt ?? '__report__';
    if (prevReportIdRef.current === id) return;
    prevReportIdRef.current = id;
    const root = cardInnerRef.current;
    if (!root) return;
    const children = Array.from(root.children);
    if (!children.length) return;
    children.forEach((child, i) => {
      gsap.fromTo(
        child,
        { y: 60, opacity: 0 },
        { y: 0, opacity: 1, duration: 1, ease: 'power2.out', delay: i * 0.1 },
      );
    });
  }, [report]);

  return (
    <div className="tl-weekly">
      {showInfoBanner && (
        <div className="tl-weekly-info">
          <Icon
            src="/icons-solid/ai-chat-01.svg"
            size={14}
            color="#ad00fe"
            baseUrl={baseUrl}
          />
          <span className="tl-weekly-info-text">
            {L.infoBanner}
          </span>
        </div>
      )}

      {/* Main content card — Figma: wide white card with 660px 중앙 컬럼 */}
      <article className="tl-weekly-card">
        {report?.generatedAt && (
          <div className="tl-weekly-card-meta">{report.generatedAt}</div>
        )}

        {isGenerating && !report ? (
          /* Loading — Figma 16839:51130. video 296×68 mix-blend-darken + Generating... text */
          <div className="tl-weekly-loading">
            <div className="tl-weekly-loading-inner">
              <video
                className="tl-weekly-loading-video"
                src={assetUrl(baseUrl, 'weekly-loader.mp4')}
                autoPlay
                loop
                muted
                playsInline
              />
              <p className="tl-weekly-loading-text">{generatingLabel}</p>
            </div>
          </div>
        ) : !report ? (
          <div className="tl-weekly-empty">
            <p className="tl-weekly-empty-text">
              {L.emptyLine1}<br />
              {L.emptyLine2}
            </p>
            <button
              type="button"
              className="tl-weekly-generate-btn"
              onClick={onGenerate}
              disabled={isGenerating}
            >
              <Icon src="/icons-solid/ai-chat-01.svg" size={20} color="var(--text-primary-on-brand)" baseUrl={baseUrl} />
              <span>{L.generateNow}</span>
            </button>
          </div>
        ) : (
        <div className="tl-weekly-card-inner" ref={cardInnerRef}>

        <div className="tl-weekly-intro">
          <header className="tl-weekly-report-head">
            {report.translate?.action ? (
              <Stack direction="row" gap="md">
                <h2 className="tl-weekly-report-title">{L.title}</h2>
                {report.translate.action}
              </Stack>
            ) : (
              <h2 className="tl-weekly-report-title">{L.title}</h2>
            )}
            <div className="tl-weekly-report-meta">
              <span className="tl-weekly-meta-item">
                <Icon src="/icons/calendar.svg" size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />
                {report.meta?.dateRange}
              </span>
              <span className="tl-weekly-meta-sep">·</span>
              <span className="tl-weekly-meta-item">
                <Icon src="/icons/file-05.svg" size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />
                {L.snippetCount(report.meta?.snippetCount ?? 0)}
              </span>
              <span className="tl-weekly-meta-sep">·</span>
              <span className="tl-weekly-meta-item">
                <Icon src="/icons/laptop-02.svg" size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />
                {L.activeDays(report.meta?.activeDays ?? 0)}
              </span>
              <span className="tl-weekly-meta-sep">·</span>
              <span className="tl-weekly-meta-item">
                <Icon src="/icons/activity-heart.svg" size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />
                {report.meta?.weekAvgHealth ?? ''}
              </span>
            </div>
            {report.translate?.notice}
          </header>

          <p className="tl-weekly-summary">{report.summary}</p>
        </div>

        {/* Daily entries — 각 엔트리가 자체 padding/border 섹션 */}
        <WeeklyDayEntries entries={report.dayEntries} tagText={L.tagText} baseUrl={baseUrl} />

        {/* Health chart + Tag counts (2-col) */}
        <WeeklyHealthTags
          healthData={report.healthData}
          average={report.meta?.weekAvgHealth ?? ''}
          weekDays={report.weekDays}
          tagCounts={report.tagCounts}
          labels={L}
          tagText={L.tagText}
        />

        {/* OKR progress — 그 주에 넣을 KR 이 없으면 제목까지 통째로 그리지 않는다 (PW-1602 커트 결정 2026-10-11) */}
        {(report.okrItems ?? []).length > 0 && (
          <section className="tl-weekly-section">
            <div className="tl-weekly-section-title">{okrChangesLabel}</div>
            <ul className="tl-weekly-okr-list">
              {(report.okrItems ?? []).map((o, i) => (
                // KR title(label) 은 OKR 간 중복될 수 있어 unique 하지 않다. index 를 함께 키로 쓴다.
                <li key={`${o.label}-${i}`} className="tl-weekly-okr-item">
                  <div className="tl-weekly-okr-row">
                    <span className="tl-weekly-okr-label">{o.label}</span>
                    <span className="tl-weekly-okr-delta" style={{ color: o.color }}>
                      {o.delta >= 0 ? '+' : ''}{o.delta}%
                    </span>
                    <span className="tl-weekly-okr-value" style={{ color: o.color }}>{o.value}%</span>
                  </div>
                  <span className="tl-weekly-okr-bar">
                    <span style={{ width: `${o.value}%`, background: o.barColor }} />
                  </span>
                  <span className="tl-weekly-okr-prev">{L.previousWeek(o.prev)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 주요 기여 / 블로커 (2-col) */}
        <section className="tl-weekly-section">
          <div className="tl-weekly-two-col">
            <div className="tl-weekly-box">
              <div className="tl-weekly-box-title">{L.contributions}</div>
              <ul className="tl-weekly-note-list">
                {(report.contributions ?? []).map((c, i) => (<li key={i}>{c}</li>))}
              </ul>
            </div>
            <div className="tl-weekly-box">
              <div className="tl-weekly-box-title">
                {L.blockers}
                {/* 배지는 빈 상태일 때만 숨긴다 — 모두 풀린 주는 «0개 미해결»(기획 시안·정책서 §17.3) */}
                {(report.blockers ?? []).length + (report.resolvedBlockers ?? []).length > 0 && (
                  <span className="tl-weekly-blocker-count">{L.unresolved((report.blockers ?? []).length)}</span>
                )}
              </div>
              {/* 미해결(blockers)은 디자이너 목록 줄 앞에 «!», 같은 주에 풀린 것(resolvedBlockers)은 ✓·흐린 글자·취소선,
                  둘 다 없으면 빈 상태 한 줄 (pivit-work PW-3029 · timeline 정책서 §17.3) */}
              {(report.blockers ?? []).length + (report.resolvedBlockers ?? []).length === 0 ? (
                <p className="tl-weekly-note-empty">{blockersEmptyLabel}</p>
              ) : (
                <ul className="tl-weekly-note-list">
                  {(report.blockers ?? []).map((b, i) => (<li key={`u${i}`} className="tl-weekly-note-unresolved">{b}</li>))}
                  {(report.resolvedBlockers ?? []).map((b, i) => (
                    <li key={`r${i}`} className="tl-weekly-note-resolved">{b}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* 다음 주 포커스 */}
        <section className="tl-weekly-section">
          <div className="tl-weekly-section-title">
            {L.nextFocus}
            {' '}
            <span className="tl-weekly-ai-suggest">{L.aiSuggested}</span>
          </div>
          <ol className="tl-weekly-recommend-list">
            {(report.nextFocus ?? []).map((x, i) => (<li key={i}>{x}</li>))}
          </ol>
        </section>

        {/* 하단 액션 — onViewHistory 핸들러가 주입된 caller(Timeline 페이지)에서만 노출.
            Report 페이지의 디테일 뷰처럼 다른 라우트에서 진입한 경우엔 표시하지 않는다. */}
        {onViewHistory && (
          <div className="tl-weekly-bottom-action">
            <button type="button" className="tl-weekly-snippet-btn" onClick={onViewHistory}>
              {L.viewHistory}
            </button>
          </div>
        )}
        </div>
        )}
      </article>
    </div>
  );
}
