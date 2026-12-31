import { useMemo, useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import Icon from '../shared/Icon.jsx';
import { isEnterKey } from '../shared/enterKey.js';

const DEFAULT_LABELS = {
  title: '매니저 노트',
  subtitle:
    '멤버에게 보이지 않는 개인 메모입니다. 1on1 AI 피드백 초안 생성에 활용됩니다.',
  close: '닫기',
  searchPlaceholder: '팀원 검색',
  memoTitle: '성향메모',
  memoPlaceholder: '',
  messagesTitle: '상시 전달 메시지',
  messagesDesc:
    '자주 전달하고 싶은 메시지나 컨텍스트를 저장하세요. 1on1 준비 단계에서 참조됩니다.',
  messagesEmpty: '',
  addPlaceholder: '전달하고 싶은 메시지 입력..',
  addButton: '추가',
  removeMessage: '삭제',
  loading: '불러오는 중…',
};

/**
 * ManagerNoteModal — 매니저 노트 모달. Figma 17414:27470.
 *
 * 좌측: 팀원 검색 + 팀원 리스트(선택 시 brand 테두리), 우측: 선택 팀원의
 * 성향메모(textarea) + 상시 전달 메시지(칩 삭제/추가).
 *
 * members 는 [{ id, name, role, avatar, note?: { memo, messages: [] } }].
 *
 * ## 두 가지 모드
 *
 * **혼자 도는 모드(기본)** — 메모·메시지 편집을 이 컴포넌트가 들고 있다. 데모용이다.
 *
 * **호스트가 값을 쥐는 모드** — `note` 를 주면 그 값만 그리고, 편집은 `onMemoChange` ·
 * `onAddMessage` · `onRemoveMessage` 로 넘긴다. 저장 상태(`status`)·불러오는 중
 * (`loading`)·불러오기 실패(`error`)도 호스트가 준다. 실제 앱이 이 길을 쓴다 —
 * 자동 저장·권한·상한이 서버와 맞물려 있어 여기서 흉내 낼 수 없기 때문이다.
 *
 * 🔴 **불러오기에 실패하면 입력칸을 그리지 않는다.** 빈 칸은 「노트가 없다」로 읽히고,
 * 그 위에 쓰면 매니저가 몇 달 쌓은 관찰을 덮어쓴다.
 *
 * 공용 창 틀(ModalShell)로 그린다 (PW-836). Esc·막 클릭·닫기 X 는 틀이 onClose 로 부른다.
 * 입력이 곧 자동 저장이라 틀의 취소/확인 푸터는 그리지 않는다(footer=null).
 * 막의 data-testid 는 `manager-note-overlay`, 창은 `manager-note-modal`.
 *
 * `memoCount` — 메모 칸 바로 아래 놓을 글자 수 줄(«(n / 10,000자)»). 없으면 아무것도 그리지 않는다.
 *
 * `status` 는 `{ tone, text, target?, retryLabel?, onRetry? }`. 저장에 실패했을 때 `retryLabel` 을 주면
 * 상태 줄 옆에 불러오기 실패와 같은 [다시 시도] 버튼을 그린다(pivit-work PW-1490).
 * `target` 은 방금 저장한 칸 — `'memo'`(기본)면 메모 글자 수 줄 오른쪽, `'messages'` 면 [추가] 줄
 * 아래에 그린다. 창 맨 위에 두면 왼쪽 팀원 목록 위라 무엇이 저장됐는지 떨어져 보인다.
 */
export default function ManagerNoteModal({
  members = [],
  initialMemberId,
  selectedMemberId,
  onSelectMember,
  note,
  onMemoChange,
  onAddMessage,
  onRemoveMessage,
  memoMaxLength,
  memoCount,
  addDisabled = false,
  limitHint,
  status,
  loading = false,
  error,
  labels: labelOverrides,
  renderAvatar,
  icons,
  baseUrl = '',
  onClose,
}) {
  const labels = { ...DEFAULT_LABELS, ...(labelOverrides ?? {}) };
  const controlled = note != null;
  const [innerId, setInnerId] = useState(initialMemberId ?? members[0]?.id);
  const selectedId = selectedMemberId ?? innerId;
  const [search, setSearch] = useState('');
  // 멤버별 편집 상태 — 혼자 도는 모드에서만 쓴다. 열려 있는 동안만 유지.
  const [memoMap, setMemoMap] = useState({});
  const [msgMap, setMsgMap] = useState({});
  const [draft, setDraft] = useState('');
  // 다른 멤버로 «넘어간 뒤에만» 입력 줄을 비운다 — 소비처가 저장 실패로 전환을 막으면 치던 글이 남는다 (pivit-work PW-4490).
  const [draftFor, setDraftFor] = useState(selectedId);
  if (draftFor !== selectedId) {
    setDraftFor(selectedId);
    setDraft('');
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return members;
    return members.filter((m) => m.name.includes(search.trim()));
  }, [members, search]);

  const selected = members.find((m) => m.id === selectedId) ?? members[0];
  if (!selected) return null;

  const memo = controlled
    ? note.memo
    : (memoMap[selected.id] ?? selected.note?.memo ?? '');
  const messages = controlled
    ? note.messages
    : (msgMap[selected.id] ?? selected.note?.messages ?? []);

  const selectMember = (m) => {
    if (onSelectMember) onSelectMember(m);
    if (selectedMemberId == null) setInnerId(m.id);
  };
  const changeMemo = (value) => {
    if (controlled) onMemoChange?.(value);
    else setMemoMap((prev) => ({ ...prev, [selected.id]: value }));
  };
  const removeMessage = (i) => {
    if (controlled) onRemoveMessage?.(i);
    else
      setMsgMap((prev) => ({
        ...prev,
        [selected.id]: messages.filter((_, idx) => idx !== i),
      }));
  };
  const addMessage = () => {
    const text = draft.trim();
    if (!text || addDisabled) return;
    if (controlled) onAddMessage?.(text);
    else
      setMsgMap((prev) => ({ ...prev, [selected.id]: [...messages, text] }));
    setDraft('');
  };

  const statusTarget = status?.target ?? 'memo';
  const statusLine = status && (
    <p
      className={`omn-status is-${status.tone ?? 'muted'}${status.retryLabel ? ' has-retry' : ''}`}
      data-testid="manager-note-status"
    >
      {status.text}
      {status.retryLabel && (
        <button
          type="button"
          className="omn-error-retry"
          onClick={status.onRetry}
          data-testid="manager-note-save-retry"
        >
          {status.retryLabel}
        </button>
      )}
    </p>
  );

  return (
    <ModalShell
      title={labels.title}
      description={labels.subtitle}
      titleId="omn-title"
      closeLabel={labels.close}
      onClose={() => onClose?.()}
      footer={null}
      zIndex={1000}
      className="omn-shell"
      bodyClassName="omn-shell-body"
      testId="manager-note-modal"
      overlayTestId="manager-note-overlay"
    >
      <div className="omn-body">
        <div className="omn-side">
          <div className="omn-search">
            <Icon src={icons?.search} size={20} color="var(--text-placeholder)" baseUrl={baseUrl} />
            <input
              type="text"
              placeholder={labels.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="omn-list">
            {filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`omn-member${m.id === selected.id ? ' is-selected' : ''}`}
                onClick={() => selectMember(m)}
              >
                <span className="omn-member-row">
                  <span className="omn-member-avatar">
                    {renderAvatar
                      ? renderAvatar(m)
                      : m.avatar && <img src={m.avatar} alt="" draggable={false} />}
                  </span>
                  <b className="omn-member-name">{m.name}</b>
                </span>
                <span className="omn-member-role">{m.role}</span>
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="omn-main">
            <p className="omn-placeholder" data-testid="manager-note-loading">
              {labels.loading}
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="omn-main">
            <div className="omn-error" data-testid="manager-note-load-error">
              <span>{error.text}</span>
              {error.retryLabel && (
                <button type="button" className="omn-error-retry" onClick={error.onRetry}>
                  {error.retryLabel}
                </button>
              )}
            </div>
          </div>
        )}

        {!loading && !error && (
        <div className="omn-main">
          <section className="omn-section">
            <p className="omn-section-title">{labels.memoTitle}</p>
            <textarea
              className="omn-memo"
              data-testid="manager-note-memo"
              value={memo}
              maxLength={memoMaxLength}
              placeholder={labels.memoPlaceholder}
              onChange={(e) => changeMemo(e.target.value)}
            />
            {/* 칸 아래 «(n / 최대자)» — 부르는 쪽이 문구를 만들어 넘긴다 (PW-1958). 저장 상태는 같은 줄 오른쪽. */}
            {(memoCount || (statusLine && statusTarget === 'memo')) && (
              <div className="omn-field-foot">
                {memoCount}
                {statusTarget === 'memo' && statusLine}
              </div>
            )}
          </section>

          <section className="omn-section">
            <div className="omn-section-head">
              <p className="omn-section-title">{labels.messagesTitle}</p>
              <p className="omn-section-desc">{labels.messagesDesc}</p>
            </div>
            <div className="omn-messages">
              {messages.length === 0 && labels.messagesEmpty && (
                <p className="omn-placeholder">{labels.messagesEmpty}</p>
              )}
              {messages.map((msg, i) => (
                <div className="omn-message-chip" key={`${msg}-${i}`}>
                  <span className="omn-message-text">{msg}</span>
                  <button
                    type="button"
                    className="omn-message-remove"
                    aria-label={labels.removeMessage}
                    onClick={() => removeMessage(i)}
                  >
                    <Icon src={icons?.xClose} size={20} color="var(--text-quaternary)" baseUrl={baseUrl} />
                  </button>
                </div>
              ))}
              {limitHint && (
                <p className="omn-limit" data-testid="manager-note-limit">
                  {limitHint}
                </p>
              )}
              <div className="omn-add-row">
                <input
                  type="text"
                  className="omn-add-input"
                  data-testid="manager-note-message-input"
                  placeholder={labels.addPlaceholder}
                  value={draft}
                  disabled={addDisabled}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (isEnterKey(e)) {
                      e.preventDefault();
                      addMessage();
                    }
                  }}
                />
                <button
                  type="button"
                  className="omn-add-btn"
                  disabled={addDisabled || draft.trim().length === 0}
                  onClick={addMessage}
                >
                  {labels.addButton}
                </button>
              </div>
              {statusTarget === 'messages' && statusLine && (
                <div className="omn-field-foot">{statusLine}</div>
              )}
            </div>
          </section>
        </div>
        )}
      </div>
    </ModalShell>
  );
}
