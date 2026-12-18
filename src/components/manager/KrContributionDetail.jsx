import { useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Tabs from '../shared/Tabs.jsx';

/**
 * KrContributionDetail — KR 드릴다운 우측 기여 상세 패널.
 * Figma 17026:23299 (스니핏 탭) / 17026:24830 (Jira 탭).
 *
 * member.detail: {
 *   snippets: [{ date, text, tags: [string] }],
 *   actions:  [{ text, due, status: { label, tone } }],
 *   jira:     [{ key, title, status: { label, tone } }],
 *   actionsEmpty?: string,  // 액션이 0건일 때 목록 자리에 보일 한 줄(예: «액션 없음»). 없으면 빈 칸 그대로
 * }
 *
 * labels: { title(name), snippets, actions } — 안 넘기면 한국어 기본값 (pivit-work PW-3926).
 */
const DETAIL_TABS = ['snippets', 'actions', 'jira'];
const DEFAULT_LABELS = {
  title: (name) => `${name}의 기여 상세`,
  snippets: '스니핏',
  actions: '액션',
  jira: 'Jira',
};

export default function KrContributionDetail({ member, labels }) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const [tab, setTab] = useState('snippets');
  const detail = member.detail ?? {};
  // 빈 상태 글은 같은 KR 화면의 디자이너 빈 상태(`.mgr-kr-empty`, KrDrilldown «연결된 팀원이 없습니다»)를 그대로 쓴다.
  const showActionsEmpty = !detail.actions?.length && !!detail.actionsEmpty;

  return (
    <div className="mgr-krd-panel">
      <div className="mgr-krd-head">
        <img className="mgr-krd-avatar" src={member.avatar} alt={member.name} draggable={false} />
        <div className="mgr-krd-title-wrap">
          <p className="mgr-krd-title">{l.title(member.name)}</p>
          <p className="mgr-krd-role">{member.role}</p>
        </div>
        <span className="mgr-krd-percent">{member.percent}%</span>
      </div>

      <div className="tl-tabs-row mgr-krd-tabs-row">
        <Tabs
          items={DETAIL_TABS.map((key) => ({ value: key, label: l[key] }))}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'snippets' && (
        <div className="mgr-krd-list">
          {detail.snippets?.map((item) => (
            <div className="mgr-krd-snippet" key={item.date + item.text}>
              <p className="mgr-krd-date">{item.date}</p>
              <p className="mgr-krd-text">{item.text}</p>
              <div className="mgr-krd-tags">
                {item.tags?.map((tag) => <StatusBadge className="mgr-krd-tag" key={tag}>{tag}</StatusBadge>)}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'actions' && showActionsEmpty && (
        <p className="mgr-kr-empty">{detail.actionsEmpty}</p>
      )}

      {tab === 'actions' && !showActionsEmpty && (
        <div className="mgr-krd-list">
          {detail.actions?.map((item) => (
            <div className="mgr-krd-row" key={item.text}>
              <span className="mgr-krd-row-title">{item.text}</span>
              <span className="mgr-krd-due">{item.due}</span>
              <StatusBadge className={`mgr-krd-pill is-${item.status.tone}`}>{item.status.label}</StatusBadge>
            </div>
          ))}
        </div>
      )}

      {tab === 'jira' && (
        <div className="mgr-krd-list">
          {detail.jira?.map((item) => (
            <div className="mgr-krd-row" key={item.key + item.title}>
              <span className="mgr-krd-key">{item.key}</span>
              <span className="mgr-krd-row-title">{item.title}</span>
              <StatusBadge className={`mgr-krd-pill is-${item.status.tone}`}>{item.status.label}</StatusBadge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
