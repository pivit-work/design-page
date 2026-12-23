import ModalShell from '../shared/ModalShell.jsx';
import TimelineWeeklyView from '../timeline/TimelineWeeklyView.jsx';
import ReportPeriodView from './ReportPeriodView.jsx';

/**
 * ReportViewerModal — 생성된 리포트/생성 중 상태를 보여주는 풀 모달.
 * Figma 17250:19627.
 *
 * 리스트 위에 오버레이로 뜨며, 좌상단에 자동 생성 시각, 우상단 X.
 * 본문은 TimelineWeeklyView 재사용 (isGenerating 이면 로딩 상태).
 *
 * 껍데기는 공용 창 틀(ModalShell · PW-836) — body 포털·ESC·막 클릭·닫기 X 를 틀이 갖는다.
 * 이 창은 제목이 없어 틀을 제목 줄 없이(title·description 미전달) 쓰고, 창 이름은 ariaLabel 로
 * 준다. 창 크기(화면 가득)는 변형 클래스 `.report-shell` 로 준다(report.css).
 *
 * Props:
 *   generatingLabel  생성 중 문구 (소비처가 i18n 문구를 넘긴다 · 없으면 TimelineWeeklyView 기본값)
 *   closeLabel  닫기 X 의 aria-label (소비처가 i18n 문구를 넘긴다)
 *   okrChangesLabel  주간 리포트 «OKR 달성도 변화» 절 제목 (PW-2587 · TimelineWeeklyView 로 넘긴다)
 *   blockersEmptyLabel  주간 리포트 «블로커» 상자의 빈 상태 문구 (pivit-work PW-3029 · TimelineWeeklyView 로 넘긴다)
 *   ariaLabel   창 이름 (제목 줄이 없어 화면 읽기 프로그램이 읽을 이름. ReportCanvas 는 리포트 기간을 넘긴다)
 *   periodReport  월간·분기·반기·연간 리포트 — 있으면 본문을 TimelineWeeklyView 대신 ReportPeriodView 로 그린다
 *                 (pivit-work PW-2399). 창 틀·크기는 주간과 같다.
 */
export default function ReportViewerModal({
  report,
  generatedAt,
  isGenerating = false,
  generatingLabel,
  baseUrl = '',
  closeLabel,
  okrChangesLabel,
  blockersEmptyLabel,
  weeklyLabels,
  ariaLabel,
  periodReport,
  onClose,
}) {
  return (
    <ModalShell
      ariaLabel={ariaLabel}
      closeLabel={closeLabel}
      onClose={onClose}
      footer={null}
      zIndex={1000}
      className="report-shell"
      bodyClassName="report-modal-body"
    >
      {generatedAt && <span className="report-modal-generated">{generatedAt}</span>}
      {periodReport ? (
        <ReportPeriodView baseUrl={baseUrl} report={periodReport} />
      ) : (
        <TimelineWeeklyView
          baseUrl={baseUrl}
          report={report}
          isGenerating={isGenerating}
          generatingLabel={generatingLabel}
          showInfoBanner={false}
          okrChangesLabel={okrChangesLabel}
          blockersEmptyLabel={blockersEmptyLabel}
          labels={weeklyLabels}
        />
      )}
    </ModalShell>
  );
}
