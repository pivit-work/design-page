/**
 * FeedbackOkrLists — OKR 컨텍스트를 펼친 몸통. 내 피드백(EvalFeedbackCanvas)의 「내 OKR」과 팀원 스레드
 * (EvalFeedbackComposeCanvas)의 「컨텍스트」 칸이 같이 쓴다.
 *
 * 시안 design-agent `screens/eval/feedback-me.html?state=okr-open` — 한 패널 안에 팀 OBJECTIVE · 개인 OBJECTIVE ·
 * INITIATIVES 가 세 열 목록으로 나란히 선다(`layout="columns"`, 진행률은 색 글자 · 건수는 아래 회색 한 줄).
 * `feedback-team-thread.html?state=context-open` — 오른쪽 좁은 칸에 위에서 아래로 쌓는다(`layout="stack"`,
 * 진행률은 검은 글자 · 건수는 KR 이름 아래 파란 «피드백 N건»), 최근 스니핏이 끝에 붙는다.
 *
 * 건수는 블록 목록과 같은 묶음(block.items)에서 센다 — 두 숫자가 어긋나지 않게.
 *
 * @param {Array<{id, unitLabel, title, progress, krIds}>} groups Objective 묶음
 * @param {Array} krBlocks · initBlocks 캔버스가 묶은 KR·이니셔티브 블록
 * @param {Array<{id, date, summary}>} [snippets] 최근 스니핏 — 비었으면 칸을 그리지 않는다
 * @param {object} L 캔버스 라벨(okrObjectiveSuffix · sectionKr · okrPanelInitiatives · okrPanelSnippets · countSuffix · feedbackCount)
 * @param {'columns'|'stack'} [layout='columns']
 * @param {string} [testIdPrefix='fbm'] 두 화면의 옛 testid(`fbm-…` · `fbmgr-…`)를 그대로 쓴다
 */
function pctTone(p) {
  if (p >= 80) return 'is-success';
  if (p >= 50) return 'is-warning';
  return 'is-danger';
}

export default function FeedbackOkrLists({ groups, krBlocks, initBlocks, snippets = [], L, layout = 'columns', testIdPrefix = 'fbm' }) {
  const tid = (s) => `${testIdPrefix}-${s}`;
  const krById = new Map(krBlocks.map((b) => [b.id, b]));
  const stack = layout === 'stack';
  const pct = (p) => (
    <span className={stack ? 'evfb-strong' : `evfb-status ${pctTone(p ?? 0)}`}>{p ?? 0}%</span>
  );

  const groupCol = (g) => (
    <div key={g.id} data-testid={tid(`okr-group-${g.id}`)}>
      {stack ? (
        <p className="evfb-list-label">{g.unitLabel}{L.okrObjectiveSuffix}</p>
      ) : (
        <h3 className="evfb-lists-title">{g.unitLabel}{L.okrObjectiveSuffix}</h3>
      )}
      <div className="evfb-rows">
        <div className="evfb-row">
          <span className="evfb-row-main evfb-strong" style={{ overflowWrap: 'anywhere' }}>{g.title}</span>
          <span className="evfb-value" style={{ width: 'auto' }} data-testid={tid(`okr-group-progress-${g.id}`)}>
            <span className="evfb-value-main">{pct(g.progress)}</span>
          </span>
        </div>
        {g.krIds.length > 0 && <span className="evfb-list-label">{L.sectionKr}</span>}
        {g.krIds
          .map((id) => krById.get(id))
          .filter(Boolean)
          .map((b) => (
            <div key={b.id} className="evfb-row" data-testid={tid(`okr-kr-${b.id}`)}>
              <span className="evfb-row-main">
                <span className="evfb-ellipsis">
                  <span className="evfb-article-badge">{b.badge}</span>
                  {stack ? '   ' : ' '}
                  {b.title}
                </span>
                {stack && b.items.length > 0 && (
                  <span className="evfb-status is-progress" style={{ fontSize: 'var(--font-size-text-xs)', paddingLeft: 36 }}>
                    {(L.feedbackCount ?? '피드백 {count}건').replace('{count}', b.items.length)}
                  </span>
                )}
              </span>
              <span className="evfb-value" style={{ width: 'auto' }}>
                <span className="evfb-value-main">{pct(b.progress)}</span>
                {!stack && b.items.length > 0 && (
                  <span className="evfb-value-sub">{b.items.length}{L.countSuffix}</span>
                )}
              </span>
            </div>
          ))}
      </div>
    </div>
  );

  const initCol = initBlocks.length > 0 && (
    <div>
      {stack ? (
        <p className="evfb-list-label">{L.okrPanelInitiatives ?? L.sectionInit}</p>
      ) : (
        <h3 className="evfb-lists-title">{L.okrPanelInitiatives ?? L.sectionInit}</h3>
      )}
      <div className="evfb-rows">
        {initBlocks.map((b) => (
          <div key={b.id} className="evfb-row" data-testid={tid(`okr-init-${b.id}`)}>
            <span className="evfb-row-main evfb-ellipsis"># {b.title}</span>
            {b.items.length > 0 && <span className="evfb-row-end">{b.items.length}</span>}
          </div>
        ))}
      </div>
    </div>
  );

  const snippetCol = snippets.length > 0 && (
    <div data-testid={tid('okr-snippets')}>
      <p className="evfb-list-label">{L.okrPanelSnippets}</p>
      <div className="evfb-rows">
        {snippets.map((s) => (
          <div key={s.id} className="evfb-row" style={{ alignItems: 'flex-start', boxShadow: 'none', minHeight: 0 }}>
            <span className="evfb-thread-sub" style={{ flex: 'none' }}>{s.date}</span>
            <span className="evfb-row-main" style={{ overflowWrap: 'anywhere' }}>{s.summary}</span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div data-testid={tid('okr-panel-body')} className={stack ? 'evfb-aside-body' : 'evfb-lists'}>
      {groups.map(groupCol)}
      {initCol}
      {stack && snippetCol}
    </div>
  );
}
