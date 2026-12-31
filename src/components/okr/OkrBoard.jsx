import { useState } from 'react';
import OkrAiInsights from './OkrAiInsights.jsx';
import OkrLinkedParents from './OkrLinkedParents.jsx';
import OkrOverallCard from './OkrOverallCard.jsx';
import OkrObjectiveSection from './OkrObjectiveSection.jsx';
import OkrFeedbackComposeModal from './OkrFeedbackComposeModal.jsx';
import OkrKrUpdateModal from './OkrKrUpdateModal.jsx';
import rowKey from './rowKey.js';
import { useOkrLabels } from './okr-labels.jsx';
import EmptyState from '../shared/EmptyState.jsx';

/**
 * OkrBoard — AI 인사이트 + 전체달성률 + Objective 테이블 + 피드백/업데이트
 * 모달 배선까지 포함한 공용 OKR 보드. 개인/팀/Company OKR 탭이 공유한다.
 *
 * board: { banner?, insights, overall, theme, objectives }
 *
 * linked: { links, parents } — 주면 «연결된 상위 OKR» 을 보드 맨 위 줄 왼쪽에, AI 인사이트를 오른쪽에 나란히 둔다
 * (Figma 17999:46647 · 2026-12-11 개정). 한쪽만 있으면 그쪽이 줄을 다 쓴다(전사 = 인사이트만 · 인사이트를 닫으면 상위 OKR 만).
 * 안 주면 종전대로 인사이트부터 그린다 — 소비처가 `OkrLinkedParents` 를 보드 위에 따로 그려도 된다.
 *
 * 세로 간격(시안): 맨 위 줄 ↔ 전체달성률 20 · 전체달성률 ↔ 표 40 · 표 제목 줄 ↔ 표 20.
 *
 * ⚠️ 모달은 반드시 document.body 에 붙어야 한다. 이 보드를 감싸는 캔버스 루트
 * (.okr-personal-area)가 position:fixed 라 스태킹 컨텍스트를 만들고, 그 안에 렌더된
 * 오버레이는 z-index:1000 이어도 사이드바(100)·헤더(90) 아래에 갇힌다 — 딤이 안 덮이고
 * 클릭까지 통과했다. 두 모달은 공용 창 틀(ModalShell)이라 틀이 스스로 body 포털로 그린다.
 *
 * 🔴 「전체 보기」 는 이 보드 안에서 모달을 열지 않는다 (PW-144). 피드백 스레드
 * 전체와 「보낸 요청」 의 정본은 수시 피드백 화면이고, OKR 은 그쪽으로 보내기만
 * 한다 — `onViewAllFeedback(kr)` 으로 소비 측에 넘긴다. 같은 정보를 두 화면에 두면
 * 어느 쪽이 정본인지 사용자가 판단해야 하고, 특히 옛 모달 안의 요청 발송 폼은
 * 「이미 스레드가 있는 KR 에 중복 요청 금지」 규칙 바깥에 있어 중복 요청을 실제로
 * 통과시켰다. 옛 패널은 `OkrKrFeedbackModal.jsx` 에 레거시로만 남아 있다.
 *
 * onCloseInsights · showInsights — 위험 신호 카드의 × 닫기(pivit-work PW-1510). onCloseInsights 를 주면 ×
 * 가 생기고, 숨길지는 소비 측이 showInsights=false 로 정한다(탭을 옮겨 다녀와도 숨은 채로 두려고).
 *
 * focusKrId · focusObjectiveId — 알림을 눌러 들어온 소비처가 «그 KR(목표)» 를 가리킬 때 준다.
 * 그 KR 이 든 목표를 펼치고 그 줄까지 화면을 내린다. 모양은 바꾸지 않는다 (pivit-work PW-2016).
 *
 * emptyMessage — 주면 Objective 표(머리 줄 + 목표 줄) 자리에만 그 문구를 점선 칸(공용 `EmptyState`)으로 그린다.
 * 위험 신호 카드·전체달성률은 그대로다 — 기획 시안 팀 화면 «Objective 0건 → 표 자리에 점선 상자»(pivit-work PW-3149).
 */
export default function OkrBoard({
  board,
  linked = null,
  icons,
  baseUrl = '',
  onKrUpdate,
  onSubmitFeedback,
  onViewAllFeedback,
  onWriteFeedback,
  onRefreshInsights,
  onInsightAction,
  onCloseInsights,
  showInsights = true,
  onToggleInitiative,
  canEditInitiative = false,
  focusKrId = null,
  focusObjectiveId = null,
  emptyMessage = null,
}) {
  const { banner, insights, overall, theme, objectives } = board;
  const L = useOkrLabels();
  // 피드백 작성 대상 KR(null=닫힘). 저장 콜백에 krId 를 전달하기 위해 kr 을 보관.
  const [composeKr, setComposeKr] = useState(null);
  const [krUpdate, setKrUpdate] = useState(null);
  // 창을 연 뒤 권한이 거둬지면 그 KR 줄에서 updateDetail 이 빠진다 — 창은 적던 값을 둔 채 저장만 막는다 (PW-4265).
  const openKr = krUpdate?.krId && objectives.flatMap((o) => o.krs ?? []).find((kr) => kr.krId === krUpdate.krId);
  const krUpdateLocked = Boolean(openKr && !openKr.updateDetail);

  return (
    <>
      <div className="okr-p-board">
      {(linked || showInsights) && (
        <div className={`okr-p-top${linked && showInsights ? ' is-split' : ''}`}>
          {linked && <OkrLinkedParents links={linked.links ?? []} parents={linked.parents ?? []} />}
          {showInsights && (
            <OkrAiInsights
              banner={banner}
              insights={insights}
              icons={icons}
              baseUrl={baseUrl}
              onRefresh={onRefreshInsights}
              onAction={onInsightAction}
              onClose={onCloseInsights}
            />
          )}
        </div>
      )}
      <div className="okr-p-board-main">
      <OkrOverallCard percent={overall.percent} status={overall.status} />

      {emptyMessage ? (
        <EmptyState title={emptyMessage} data-testid="okr-board-empty" />
      ) : (<div className="okr-p-table">
      <div className="okr-p-table-head">
        <span className="okr-p-theme">{theme}</span>
        <span className="okr-p-table-col is-weight">Weight</span>
        <span className="okr-p-table-col is-pic">PIC</span>
      </div>

      <div className="okr-p-objectives">
        {objectives.map((objective, i) => (
          <OkrObjectiveSection
            key={rowKey(objective, i, 'label')}
            objective={objective}
            icons={icons}
            baseUrl={baseUrl}
            defaultExpanded={i === 0}
            // 소비처가 onWriteFeedback 을 주면 작성 창을 열지 않고 그쪽에 넘긴다 — 피드백을
            // 다른 화면(수시 피드백)에서 쓰는 소비처용 (PW-1600 · okr-policy §8.4).
            onWriteFeedback={(kr) => (onWriteFeedback ? onWriteFeedback(kr) : setComposeKr(kr))}
            onViewFeedback={(kr) => onViewAllFeedback?.(kr)}
            onUpdateKr={(kr) => kr.updateDetail && setKrUpdate({ ...kr.updateDetail, title: kr.title })}
            onToggleInitiative={onToggleInitiative}
            canEditInitiative={canEditInitiative}
            focusKrId={focusKrId}
            focusObjectiveId={focusObjectiveId}
          />
        ))}
      </div>
      </div>)}
      </div>
      </div>

      {composeKr && (
        <OkrFeedbackComposeModal
          title={L('board.writeFeedback')}
          placeholder=""
          submitLabel={L('board.feedbackSubmit')}
          icons={icons}
          baseUrl={baseUrl}
          onClose={() => setComposeKr(null)}
          // 🔴 소비처의 약속을 그대로 돌려준다 — 창이 저장 결과를 기다려 실패하면 열어 둔다 (PW-966).
          onSubmit={(text) => {
            const trimmed = text.trim();
            return trimmed && composeKr.krId ? onSubmitFeedback?.(composeKr.krId, trimmed) : undefined;
          }}
        />
      )}
      {krUpdate && (
        <OkrKrUpdateModal
          detail={krUpdate}
          locked={krUpdateLocked}
          icons={icons}
          baseUrl={baseUrl}
          onClose={() => setKrUpdate(null)}
          // 🔴 소비처가 돌려준 약속(Promise)을 **그대로 되돌려 준다.** 여기서 삼키면
          // 모달은 저장이 끝난 줄 알고 바로 닫히고, 거절된 약속은 아무도 안 받는 채로
          // 남는다 — 저장이 실패해도 창이 사라지던 원인이 이 한 줄이었다 (PW-823).
          onConfirm={(value, meta) => (krUpdate.krId ? onKrUpdate?.(krUpdate.krId, value, meta) : undefined)}
        />
      )}
    </>
  );
}
