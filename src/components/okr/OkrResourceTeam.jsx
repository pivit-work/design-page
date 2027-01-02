import { useEffect, useState } from 'react';
import Icon from '../shared/Icon.jsx';
import { RsStatCard, RsStatusBadge, RsStackBar, RsBullets, RsCommentThread } from './OkrResourcePieces.jsx';
import rowKey from './rowKey.js';
import { OKR_RESOURCE_DEFAULT_LABELS } from './okrResourceLabels.js';
import { isEnterKey } from '../shared/enterKey.js';

/**
 * OkrResourceTeam — 내 리소스 '팀 현황' 뷰 (직속 팀원).
 * Figma 17478:22890 (접힘) / 23383 (코멘트 패널 펼침) / 24312 (복수 펼침).
 *
 * 스탯 4(팀원 총원/여유/몰입/과부하) → 팀원 카드: 아바타·이름·직함·상태 배지·
 * 투입% + 스택 바 + 색상 불릿 + 우측 '항목 n/코멘트 n' 메타와 펼침 화살표
 * (닫힘 ▼ / 펼침 ▲ — Figma 23487 rotate-180 은 펼친 상태). 펼치면 매니저 코멘트
 * 스레드 + 입력줄. [코멘트 남기기] 는 onComment(member, text) 의 결과를 기다린 뒤 스레드에
 * 달고(작성자 = data.commentAuthor) 입력칸을 비운다(정책서 §9 「저장 후 입력창 비움」).
 * false 를 돌려주거나 실패하면 스레드에 달지 않고 쓴 글을 입력칸에 그대로 둔다 — 저장 안 된
 * 코멘트가 목록에 남고 글은 지워지던 일을 막는다(PW-1787). 기다리는 동안 다시 눌러도 한 번만 보낸다.
 */
/** `onOpenProject(projectId)` — 팀원 칩 가운데 원장이 있는 프로젝트를 눌렀을 때 (PW-1865). 없으면 칩은 글자뿐이다. */
/** `more` — 팀원 카드 목록 끝에 놓는 호스트 자리([더 보기]). 안 주면 지금과 같다. */
/** `concealed` — 다른 서브탭을 보는 동안 감춘다. 떼지 않아 쓰던 코멘트와 펼침이 남는다 (PW-4624). */
/** `scopeHelp` — 탭 본문 첫 제목(조직 이름) 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
export default function OkrResourceTeam({ data, icons, baseUrl = '', onComment, onOpenProject, labels: L = OKR_RESOURCE_DEFAULT_LABELS, scopeHelp, more, concealed = false, unsavedRef }) {
  const T = L.team;
  const [openIds, setOpenIds] = useState({});
  const [drafts, setDrafts] = useState({});
  // 쓰던 코멘트가 있는지 캔버스가 읽는 ref — 프로젝트 링크가 이동 방식을 가른다(PW-4624).
  const unsaved = Object.values(drafts).some((text) => text.trim() !== '');
  useEffect(() => {
    if (!unsavedRef) return undefined;
    unsavedRef.current = unsaved;
    return () => { unsavedRef.current = false; };
  }, [unsavedRef, unsaved]);
  const [added, setAdded] = useState({});
  const [sending, setSending] = useState({});
  const toggle = (id) => setOpenIds((p) => ({ ...p, [id]: !p[id] }));

  // 펼침·초안·추가 코멘트는 모두 rowKey 로 담는다. 이름으로 담으면 동명이인 둘이
  // 한 칸을 나눠 써서, 한 명을 펼치면 둘 다 펼쳐지고 초안·코멘트가 섞인다 (PW-308).
  // 새 코멘트는 맨 위에 단다 — member.comments 도 새것이 위다(정책서 §6 「리스트 prepend」 · PW-1499).
  const commentsOf = (member, i) => [...(added[rowKey(member, i)] ?? []), ...member.comments];
  const submit = async (member, i) => {
    const rk = rowKey(member, i);
    const text = (drafts[rk] ?? '').trim();
    if (!text || sending[rk]) return;
    setSending((p) => ({ ...p, [rk]: true }));
    let ok;
    try {
      ok = await onComment?.(member, text);
    } catch {
      ok = false;
    } finally {
      setSending((p) => ({ ...p, [rk]: false }));
    }
    if (ok === false) return;
    const comment = {
      author: data.commentAuthor?.name ?? T.me,
      avatar: data.commentAuthor?.avatar,
      date: data.commentDate ?? '',
      text,
    };
    setAdded((p) => ({ ...p, [rk]: [comment, ...(p[rk] ?? [])] }));
    setDrafts((p) => ({ ...p, [rk]: '' }));
  };

  return (
    <div className="rsx-team" style={concealed ? { display: 'none' } : undefined}>
      <p className={`rsx-scope-label${scopeHelp ? ' tvh-title-row' : ''}`}>{data.label}{scopeHelp}</p>
      <div className="rsx-stats">
        <RsStatCard label={T.total} value={data.stats.total} tone="brand" />
        <RsStatCard label={T.relaxed} value={data.stats.relaxed} />
        <RsStatCard label={T.focused} value={data.stats.focused} />
        <RsStatCard label={T.overloaded} value={data.stats.overloaded} tone={data.stats.overloaded > 0 ? 'bad' : ''} />
      </div>

      {data.members.map((member, i) => {
        const rk = rowKey(member, i);
        return (
        <div className="rsx-member-group" key={rk}>
          <div className="rsx-member">
            <div className="rsx-member-main">
              <div className="rsx-member-head">
                <div className="rsx-member-who">
                  <img className="rsx-avatar" src={member.avatar} alt={member.name} draggable={false} />
                  <span className="rsx-member-name">{member.name}</span>
                  <span className="rsx-member-role">{member.role}</span>
                  <RsStatusBadge status={member.status} labels={L} />
                </div>
                {member.pct != null && <span className="rsx-member-pct">{member.pct}%</span>}
              </div>
              <div className="rsx-member-bar-row">
                <RsStackBar segments={member.segments} total={member.pct ?? 0} />
                <div className="rsx-member-meta">
                  <p>{T.items(member.items.length)}</p>
                  <p>{T.comments(commentsOf(member, i).length)}</p>
                </div>
              </div>
              <RsBullets items={member.items} onOpenProject={onOpenProject} openTitle={T.openProject} cannotOpenTitle={T.cannotOpenProject} />
            </div>
            <button
              type="button"
              className={`rsx-caret-btn${openIds[rk] ? ' is-open' : ''}`}
              onClick={() => toggle(rk)}
              aria-label={T.toggleAria(member.name, !!openIds[rk])}
            >
              <Icon src={icons.chevronDown} size={24} color="var(--text-tertiary)" baseUrl={baseUrl} />
            </button>
          </div>
          {openIds[rk] && (
            <div className="rsx-member-panel">
              <p className="rsx-section-title">{L.managerComments}</p>
              <RsCommentThread comments={commentsOf(member, i)} />
              <div className="rsx-comment-input-row">
                <input
                  placeholder={data.commentPlaceholder}
                  aria-label={T.commentAria(member.name)}
                  value={drafts[rk] ?? ''}
                  onChange={(e) => setDrafts((p) => ({ ...p, [rk]: e.target.value }))}
                  onKeyDown={(e) => { if (isEnterKey(e)) submit(member, i); }}
                />
                <button type="button" className="rsx-gray-btn is-md" onClick={() => submit(member, i)}>{T.commentSubmit}</button>
              </div>
            </div>
          )}
        </div>
        );
      })}
      {more}
    </div>
  );
}
