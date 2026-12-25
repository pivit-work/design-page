import Button from '../shared/Button.jsx';
import { CheckGlyph } from '../shared/lineIcons.jsx';
import EvalBoldText from './EvalBoldText.jsx';
import EvalTeamCommitteeAvatar from './EvalTeamCommitteeAvatar.jsx';
import EvalTeamCommitteeMeter from './EvalTeamCommitteeMeter.jsx';

/**
 * EvalTeamCommitteeSubjectDetail — 캘리브레이션 위원회 탭 오른쪽 «한 사람 상세» (조회 전용).
 * 위원회 확정 등급 → 히스토리 · 의견 → 평가 상세(OKR · 답 · 점수) · 위원회 전달 내용 · 인사 정보 → 꼬리 글.
 * 시안 design-agent screens/eval/team-committee.html. (2026-12-09 EvalTeamCommitteeCanvas 에서 파일당 부품 하나로 뗌)
 *
 * Props: s(대상자) · L(라벨) · grades · labelOf(key→이름) · tone(key→색 클래스) · flow(from,to,…→노드)
 *        · okrPrivate · onOpenWorkspace(위원장만 — 없으면 버튼 없음)
 */

function fmt(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : `{${k}}`));
}

export default function EvalTeamCommitteeSubjectDetail({ s, L, grades, labelOf, tone, flow, okrPrivate, onOpenWorkspace }) {
  const changed = s.firstGradeKey !== s.finalGradeKey;
  const trend = s.trend || [];
  const note = s.note;
  return (
    <article className="evtcm-detail" data-testid="evtcm-subject-detail">
      <header className="evtcm-detail-head">
        <span className="evtcx-person">
          <EvalTeamCommitteeAvatar name={s.name} photo={s.avatar} />
          <span className="evtcx-person-text">
            <span className="evtcx-person-name">{s.name}</span>
            <span className="evtcx-person-role">{s.job}</span>
          </span>
        </span>
        {trend.length > 0 && (
          <span className="evtcm-trend">
            <span className="evtcx-dim evtcx-xs">{fmt(L.trend, { n: trend.length })}</span>
            <span className="evtcm-trend">
              {trend.map((g, i) => (
                <span key={i} className={`evtcx-status evtcx-xs ${tone(g)}`}>
                  {g ? labelOf(g) : '-'}
                </span>
              ))}
            </span>
          </span>
        )}
      </header>

      {/* 결론 먼저: 위원회 확정 등급 */}
      <section className="evtcm-block">
        <h4 className="evtcm-block-title">
          {L.verdictTitle} <span className="evtcx-dim evtcx-xs">{L.verdictSub}</span>
        </h4>
        <div className="evtcm-verdict">
          {flow(s.firstGradeKey, s.finalGradeKey)}
          {changed ? (
            <>
              <span className="evtcx-status evtcx-xs is-warning">{L.committeeAdjusted}</span>
              <span className="evtcx-status evtcx-xs is-warning">
                {fmt(L.changedFrom, { grade: labelOf(s.firstGradeKey) })}
              </span>
              {s.adjustedBy && (
                <span className="evtcx-status evtcx-xs">{fmt(L.adjustedBy, { name: s.adjustedBy })}</span>
              )}
            </>
          ) : (
            <span className="evtcx-status evtcx-xs is-success evtcm-keep">
              <CheckGlyph size={16} />
              {L.kept}
            </span>
          )}
        </div>
        <p className="evtcx-dim evtcx-xs">
          {fmt(L.scaleNote, { n: grades.length, grade: labelOf(s.firstGradeKey) })}
        </p>
      </section>

      <div className="evtcm-grid">
        <section className="evtcm-block">
          <h4 className="evtcm-block-title">{L.historyTitle}</h4>
          <ul className="evtcm-log">
            {(s.history || []).map((h, i) => (
              <li key={i} className="evtcm-log-item">
                <div className="evtcm-log-head">
                  <span className="evtcx-sm" style={{ fontWeight: 600 }}>
                    {h.who}
                  </span>
                  {h.role && <span className="evtcx-status evtcx-xs">{h.role}</span>}
                  {h.fromKey && h.toKey && h.fromKey !== h.toKey ? (
                    flow(h.fromKey, h.toKey, 'evtcx-xs', false)
                  ) : (
                    <span className="evtcx-status evtcx-xs is-success evtcm-keep">
                      <CheckGlyph size={16} />
                    </span>
                  )}
                  {h.at && <span className="evtcx-status is-plain evtcx-xs">{h.at}</span>}
                </div>
                {h.note && <p className="evtcm-text">{h.note}</p>}
              </li>
            ))}
          </ul>
        </section>
        <section className="evtcm-block">
          <h4 className="evtcm-block-title">
            {L.opinionTitle} <span className="evtcx-dim evtcx-xs">{L.opinionSub}</span>
          </h4>
          {(s.opinions || []).length === 0 ? (
            <p className="evtcx-dim evtcx-xs">{L.opinionEmpty}</p>
          ) : (
            s.opinions.map((o, i) => (
              <p key={i} className="evtcm-text">
                <strong>{o.who}</strong> {o.text}
              </p>
            ))
          )}
        </section>
      </div>

      <hr className="evtcm-divider" />

      <div className="evtcm-grid">
        <section className="evtcm-block">
          <h4 className="evtcm-block-title">{L.evidenceTitle}</h4>
          {okrPrivate ? (
            <div className="evtcm-meter is-lead">
              <div className="evtcm-meter-head">
                <span>{L.okrRate}</span>
                <span className="evtcx-status evtcx-xs">{L.okrPrivate}</span>
              </div>
            </div>
          ) : (
            s.okr && (
              <>
                <EvalTeamCommitteeMeter lead label={L.okrRate} rate={s.okr.rate} />
                {(s.okr.krs || []).length > 0 && (
                  <div className="evtcm-krs">
                    {s.okr.krs.map((kr) => (
                      <EvalTeamCommitteeMeter key={kr.title} label={kr.title} rate={kr.rate} />
                    ))}
                  </div>
                )}
              </>
            )
          )}
          {(s.answers || []).length > 0 && (
            <dl className="evtcm-dl">
              {s.answers.map((a) => (
                <div key={a.label}>
                  <dt>{a.label}</dt>
                  <dd>{a.text}</dd>
                </div>
              ))}
            </dl>
          )}
          {(s.scores || []).length > 0 && (
            <dl className="evtcm-dl is-inline is-scores">
              {s.scores.map((a) => (
                <div key={a.label}>
                  <dt>{a.label}</dt>
                  <dd>{a.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <div className="evtcm-col">
          {note && (
            <section className="evtcm-block">
              <h4 className="evtcm-block-title">
                {L.noteTitle} <span className="evtcx-status evtcx-xs">{L.noteTag}</span>{' '}
                <span className="evtcx-dim evtcx-xs">{L.noteSub}</span>
              </h4>
              {note.author && <p className="evtcx-dim evtcx-xs">{fmt(L.noteAuthor, { name: note.author })}</p>}
              <dl className="evtcm-dl">
                {note.comment && (
                  <div>
                    <dt>{L.noteComment}</dt>
                    <dd>{note.comment}</dd>
                  </div>
                )}
                {note.promotion && (
                  <div>
                    <dt>
                      {L.notePromotion} <span className="evtcx-status">{note.promotion.value}</span>
                    </dt>
                    <dd>{note.promotion.text}</dd>
                  </div>
                )}
                {note.compensation && (
                  <div>
                    <dt>
                      {L.noteCompensation} <span className="evtcx-status">{note.compensation.value}</span>
                    </dt>
                    <dd>{note.compensation.text}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}
          {note && ((s.profile || []).length > 0 || (s.summary || []).length > 0) && <hr className="evtcm-divider" />}
          {(s.profile || []).length > 0 && (
            <dl className="evtcm-dl is-inline">
              {s.profile.map((p) => (
                <div key={p.label}>
                  <dt>{p.label}</dt>
                  <dd>{p.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {(s.summary || []).length > 0 && (
            <dl className="evtcm-dl">
              {s.summary.map((p) => (
                <div key={p.label}>
                  <dt>{p.label}</dt>
                  <dd>{p.text}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <div className="evtcm-detail-foot">
        <p className="evtcx-dim evtcx-xs">
          <EvalBoldText text={L.detailFoot} />
        </p>
        {onOpenWorkspace && (
          <Button variant="ghost" size="sm" onClick={onOpenWorkspace}>
            {L.detailWorkspace}
          </Button>
        )}
      </div>
    </article>
  );
}
