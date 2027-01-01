// Shared
export { default as Icon } from './shared/Icon.jsx';
export { default as SegmentedControl } from './shared/SegmentedControl.jsx';
export { applyThemeMode, readThemeMode, resolveThemeMode, setThemeMode, startThemeMode, useThemeMode, THEME_MODES, DEFAULT_THEME_MODE } from './shared/themeMode.js';
export { default as Tabs } from './shared/Tabs.jsx';
export { default as Button } from './shared/Button.jsx';
export { default as DatePicker } from './shared/DatePicker.jsx';
export { default as DateInput } from './shared/DateInput.jsx';
export { default as TimeInput } from './shared/TimeInput.jsx';
export { resolveUiLocale, datePickerLabels } from './shared/uiLocale.js';
export { default as ModalShell } from './shared/ModalShell.jsx';
export { default as ModalLayer } from './shared/ModalLayer.jsx';
export { default as useDismissLayer } from './shared/useDismissLayer.js';
export { default as SidePanelShell } from './shared/SidePanelShell.jsx';
export { default as ConfirmModal } from './shared/ConfirmModal.jsx';
export { default as RosterTable } from './shared/RosterTable.jsx';
export { default as StatusBadge } from './shared/StatusBadge.jsx';
export { default as UnitPath } from './shared/UnitPath.jsx';
export { default as DueBadge } from './shared/DueBadge.jsx';
export { TONES, TONE_NAMES, STATUS_TONE, toneForStatus } from './shared/statusBadgeTones.js';
export { default as Toast } from './shared/Toast.jsx';
// 마우스를 올리면 0.3초 뒤 뜨는 설명 말풍선 (PW-1123). 스타일은 tooltip.css(index.css 가 끌어온다)
export { default as Tooltip } from './shared/Tooltip.jsx';
export { default as WordTip } from './shared/WordTip.jsx';
export { setMoneyFormat } from './shared/money.js';
export { TOOLTIP_DELAY } from './shared/tooltipGroup.js';
// 기능 화면 «?» 튜토리얼 도움말 버튼·말풍선과 오른쪽 아래 영상 창 (pivit-work PW-2430). 스타일은 tutorial-help.css
export { default as TutorialHelpButton } from './shared/TutorialHelpButton.jsx';
export { default as TutorialVideoDock } from './shared/TutorialVideoDock.jsx';
// 페이지 넘김·켜기/끄기 스위치·불러오는 동안 보이는 것 (PW-1010). 스타일은 index.css 가 끌어온다
export { default as Pagination } from './shared/Pagination.jsx';
// 목록 맨 아래 [더 보기] — 조직도 구성원 표의 버튼 모양 (pivit-work PW-1941). 스타일은 load-more.css(index.css 가 끌어온다)
export { default as LoadMoreButton } from './shared/LoadMoreButton.jsx';
// 한 칸씩 오가는 ‹ … › 줄 — 팀 타임라인 「‹ 오늘 ›」·내 리소스 「‹ 달 ›」 (PW-1185)
export { default as StepNavButton, StepNav } from './shared/StepNav.jsx';
export { default as Switch } from './shared/Switch.jsx';
// 줄을 쌓고 줄 사이를 틀이 띄운다 — 줄마다 여백을 적지 않는다. 스타일은 stack.css(index.css 가 끌어온다)
export { default as Stack } from './shared/Stack.jsx';
export { STACK_GAPS } from './shared/stackGaps.js';
export { default as Spinner } from './shared/Spinner.jsx';
export { default as Skeleton, SkeletonList } from './shared/Skeleton.jsx';
export { default as LoadingState } from './shared/LoadingState.jsx';
// 입력칸 공용 부품 — 이름표·오류 문구 틀과 칸들 (PW-1012). 스타일은 form-field.css(App.css 가 끌어온다)
export { default as FormField, FieldError } from './shared/FormField.jsx';
export { default as TextInput } from './shared/TextInput.jsx';
export { default as PasswordInput } from './shared/PasswordInput.jsx';
export { default as TextArea } from './shared/TextArea.jsx';
export { default as Select } from './shared/Select.jsx';
export { default as Checkbox } from './shared/Checkbox.jsx';
export { default as Radio } from './shared/Radio.jsx';
export { default as SearchInput } from './shared/SearchInput.jsx';
// 이름을 쳐서 찾는 «하나 고르기» 칸 (PW-1879). 스타일은 search-select.css(App.css 가 끌어온다)
export { default as SearchSelect } from './shared/SearchSelect.jsx';
export { filterSearchOptions } from './shared/searchOptions.js';
// 빈 화면 안내 · 사람 원 · 칩 (PW-1014). 스타일은 empty-state.css · avatar.css · status-badge.css 의 「칩」 절
export { default as EmptyState } from './shared/EmptyState.jsx';
export { default as EmptyPaper } from './shared/EmptyPaper.jsx';
export { default as Avatar } from './shared/Avatar.jsx';
// 사람 고르는 목록의 사람 한 줄 (PW-3375) — 1on1 «매니저 지정» 후보 줄(.ons-candidate*) 그대로.
// 스타일은 one_on_one.css(styles/one-on-one.css) + person-pick-row.css(App.css 가 끌어온다)
export { default as PagedListEnd } from './shared/PagedListEnd.jsx';
export { default as PersonPickRow, PersonPickRows } from './shared/PersonPickRow.jsx';
export { default as Chip } from './shared/Chip.jsx';
export { default as ChipFold } from './shared/ChipFold.jsx';
export { default as AnchoredLayer } from './shared/AnchoredLayer.jsx';
export {
  default as RecordingPlayerRow,
  RecordingPlayerDivider,
} from './shared/RecordingPlayerRow.jsx';
export { default as AiFailBox } from './shared/AiFailBox.jsx';
// 녹음 시간 소진 안내 — 회의록 목록·1on1 녹음 바 (PW-1023). 스타일은 recording-limit-notice.css
export { default as RecordingLimitNotice } from './shared/RecordingLimitNotice.jsx';
// 글씨와 칸 — 디자이너가 회의 화면에 그린 섹션 제목·이름표·작은 보조 글씨·회색 칸·연두 안내 카드를
// 값 그대로 꺼낸 부품 (2026-10-12). HintText·KeyHint 는 화면에 있던 모양을 옮긴 것 — 디자이너 검수 필요.
// 스타일은 shared-text.css(index.css 가 끌어온다)
export {
  SectionTitle,
  MetaLabel,
  NoteText,
  ReadonlyBox,
  NoticeCard,
  ModalDescription,
  WarningText,
  HintText,
  KeyHint,
} from './shared/SharedText.jsx';
// 바뀐 값 목록 — 저장 전 확인 창의 «이전 → 새» (pivit-work PW-3905). 스타일은 shared-text.css
export { default as ChangeList } from './shared/ChangeList.jsx';
// 사람 수 한 줄 — 확인 창의 «누가 영향받나», 누르면 이름이 펼쳐진다. 스타일은 shared-text.css
export { default as CountRow } from './shared/CountRow.jsx';
// 두 곳 이상에서 쓰는 선 아이콘 — 그림은 한 벌만 (PW-1011)
export {
  CloseGlyph,
  PlusGlyph,
  CheckGlyph,
  CheckCircleGlyph,
  CheckCircleSolidGlyph,
  ChevronDownGlyph,
  ChevronUpGlyph,
  ChevronLeftGlyph,
  ChevronRightGlyph,
  ArrowRightGlyph,
  ArrowLeftGlyph,
  AlertTriangleGlyph,
  InfoGlyph,
  ClockGlyph,
  LockGlyph,
  LockKeyholeSquareGlyph,
  EyeGlyph,
  SearchGlyph,
  UserGlyph,
  UsersGlyph,
  PencilGlyph,
  FileTextGlyph,
  FolderGlyph,
  ChatGlyph,
  MailGlyph,
  CalendarGlyph,
  UploadGlyph,
  DownloadGlyph,
  SettingsGlyph,
  CrownGlyph,
  PauseGlyph,
  ConnectorCurveGlyph,
  ConnectorElbowGlyph,
  DragHandleGlyph,
  SparkleGlyph,
  ThumbsUpGlyph,
  BookOpenGlyph,
  PopOutGlyph,
  CornerAngleGlyph,
  CornerSmoothGlyph,
  ContractVerticalGlyph,
  ExpandVerticalGlyph,
  ExpandScreenGlyph,
  DownloadSolidGlyph,
} from './shared/lineIcons.jsx';

// Layout
export { default as Sidebar } from './layout/Sidebar.jsx';
export { default as TopNav } from './layout/TopNav.jsx';
export { default as AppFrame } from './layout/AppFrame.jsx';
export { default as ContentArea } from './layout/ContentArea.jsx';
// 휴대폰 배치(폭 768px 미만 · pivit-work PW-3465)
export { default as MobileTopBar } from './layout/MobileTopBar.jsx';
export { default as MobileBottomBar, MobileBarSlot, MobileBarSpacer } from './layout/MobileBottomBar.jsx';
export { default as MobileNavScrim } from './layout/MobileNavScrim.jsx';
export { default as MobilePcOnly } from './layout/MobilePcOnly.jsx';
export { default as MobileHScroll } from './layout/MobileHScroll.jsx';
export { default as MobileClamp } from './layout/MobileClamp.jsx';
export { LeaveMobileHero, LeaveMobileItem, LeaveMobileSplit } from './leave/LeaveMobileParts.jsx';
export { default as ImpersonationBanner } from './layout/ImpersonationBanner.jsx';

// Org Chart
export { default as OrgChartViewport, collapsedBelowRoot } from './orgchart/OrgChartViewport.jsx';
export {
  default as OrgCanvasFrame,
  OrgToolButton,
  OrgToolbarGroup,
  OrgZoomButtons,
  OrgLineStyleToggle,
  OrgExpandAllToggle,
} from './orgchart/OrgCanvasFrame.jsx';
export { default as OrgChartTreeView } from './orgchart/OrgChartTreeView.jsx';
export {
  DeptCard,
  MemberCard,
  OrgNode,
  BezierConnectors,
  ProfileModal,
  WorkHoursAdjustPanel,
  OrgChartCanvas,
  ProjectCanvas,
  OrgListCanvas,
  AsOfButton,
  SquadCanvas,
  OrgMemberListCanvas,
  OrgPlaceCanvas,
  OrgEntityCanvas,
  OrgEntityContext,
  useOrgEntity,
  EntityPicker,
  EntityBadge,
  EntityCountBadge,
  EntityFlag,
  EntitySwatch,
  ENTITY_COLORS,
  entityTone,
  countryCodeOf,
  OfficeSpace,
  SquadFormCard,
  SquadProjectSection,
  ProjectDetailCanvas,
  ProjectDetailCanvasSkeleton,
  projectStatusCode,
  projectStatusText,
  projectStatusTone,
  CapacityBar,
  SquadComposition,
  SquadAssignPopover,
  SquadHistoryPopover,
  SQUAD_CAPACITY,
  SQUAD_DEFAULT_ASSIGN_PCT,
  SQUAD_PALETTE,
  SQUAD_STATUS,
  SQUAD_STATUS_TRANSITIONS,
  squadStatusMeta,
  squadStatusLabel,
  isCountedStatus,
  transitionsFrom,
  planSegments,
  plannedTotalPct,
  isCapacityUnset,
  isCapacityIdle,
  CAPACITY_IDLE_HINT,
  unsetCapacityCount,
  squadCountOf,
  capacityState,
  squadComposition,
  sqShare,
  leadOf,
  LEVEL_COLORS,
  MEMBER_STATUSES,
  STATUS_KEYS,
  DEFAULT_PROFILE,
  PositionsContext,
  ModalContext,
  MoveContext,
  DragContext,
  loadPositions,
  savePositions,
  usePositions,
  useDrag,
  // 조직도 접힘 기억 — 펼친 조직만 사람을 받는 호스트가 캔버스를 그리기 전에 무엇을 받을지 정한다(pivit-work PW-1137)
  collapsedStorageKey,
  loadCollapsed,
  ORGCHART_LABELS,
  OrgLabelsContext,
  makeOrgLabels,
  useOrgLabels,
} from './orgchart/index.js';

// Timeline
export {
  TimelineCanvas,
  NameColumn as TimelineNameColumn,
  TimelineGrid,
  MeetingBlock as TimelineMeetingBlock,
  TimelineDataProvider,
  useTimelineData,
  MEMBER_COLORS as TIMELINE_MEMBER_COLORS,
  memberPalette as timelineMemberPalette,
  formatIsoDate as timelineFormatIsoDate,
  WeeklyDayEntries,
  WeeklyHealthTags,
  TODAY_STR as TIMELINE_TODAY_STR,
} from './timeline/index.js';

// Meetings (회의록)
export {
  MeetingsCanvas,
  MeetingInProgressModal,
  MeetingEndConfirmModal,
  MeetingRecordContent,
  MeetingDiscussionFigures,
  MeetingTranscript,
  RecordMaterialsFold,
  MeetingShareContent,
  RecordMethodModal,
  MicSelectModal,
  MeetingStartFlow,
  MeetingGeneratingModal,
  MeetingSyncToast,
} from './meetings/index.js';

// 1on1
export {
  ProgressBar as OneOnOneProgressBar,
  Tag as OneOnOneTag,
  StatusBadge as OneOnOneStatusBadge,
  StatCard as OneOnOneStatCard,
  MemberCard as OneOnOneMemberCard,
  OneOnOneDashboardCanvas,
  OneOnOneDetailModal,
  LiveGuideCard as OneOnOneLiveGuideCard,
  OneOnOnePastSessionList,
  OneOnOneMemberCanvas,
  OneOnOneMemberMeetingsCanvas,
  MemberOneOnOneView as OneOnOneMemberView,
  MemberRecordingWidget as OneOnOneMemberRecordingWidget,
  ManagerNoteModal,
  PROGRESS_COLORS as ONEONONE_PROGRESS_COLORS,
  STATUS_BADGE as ONEONONE_STATUS_BADGE,
  TAG_TYPES as ONEONONE_TAG_TYPES,
} from './oneonone/index.js';

// OKR
export {
  OkrTabNav,
  OkrToolbar,
  OkrPeriodSelect,
  OkrSelectMenu,
  OkrDashboardCanvas,
  OkrGroupCard,
  OkrGroupNode,
  ObjectiveRow,
  OkrProgressBar,
  OkrMemberChip,
  OkrConnectors,
  OkrDetailModal,
  OkrPersonalCanvas,
  OkrLinkedParents,
  OkrAiInsights,
  OkrOverallCard,
  OkrObjectiveSection,
  OkrFeedbackComposeModal,
  OkrKrFeedbackModal,
  OkrKrUpdateModal,
  OkrStrategyCanvas,
  OkrContextBanner,
  OkrContextSetupModal,
  OkrResourceCanvas,
  OkrResourceSquadCap,
  OkrResourceMyInput,
  OkrResourceTeam,
  OkrResourceOrg,
  OkrResourceTeamModal,
  OKR_RESOURCE_DEFAULT_LABELS,
  OkrContextSetupCanvas,
  OkrHistoryQuarter,
  OkrHistoryList,
  OkrBoard,
  OkrTeamCanvas,
  OkrTeamMemberRail,
  OkrMemberReadonlyView,
  OkrComposeFullModal,
  OkrSetupWizardModal,
  OkrWizardEntryButton,
  OkrHeaderActions,
  OkrReadOnlyBadge,
  OkrGhostButton,
  OkrWriteButton,
  OkrTabPlaceholder,
} from './okr/index.js';

// Report
export {
  ReportCanvas,
  ReportWeeklyRow,
  ReportStatsRow,
  ReportViewerModal,
  ReportPeriodView,
  MyReportBody,
  MyReportNotice,
  MyReportSkeleton,
  MyReportSummary,
  MyReportWindow,
  ReportAiBar,
  ReportEditField,
  ReportEditList,
  ReportLineEditRow,
  ReportShareModal,
  ReportSuggestion,
  ReportVersionMenu,
  ReportWorkEditRow,
} from './report/index.js';

// Snippet (스니핏 히스토리)
export {
  SnippetCanvas,
  SnippetMemberAvatars,
  SnippetListRow,
  SnippetDatePicker,
  ListText,
  continueListText,
  parseListBlocks,
} from './snippet/index.js';

// Action items (액션 아이템)
export {
  ActionItemsCanvas,
  ActionItemsEmptyState,
  ActionItemDeadlineEditor,
} from './actionitems/index.js';

// Resource (리소스 투입 현황)
export { ResourceCanvas } from './resource/index.js';

// Manager
export {
  ManagerCanvas,
  ManagerMemberCard,
  ManagerMemberHex,
  ManagerStatusBadge,
  ManagerSummaryCard,
  ManagerStatTile,
  ManagerSectionHeading,
  ManagerWorkFlowSection,
  ManagerKrDrilldown,
  ManagerKrMemberCard,
  ManagerKrContributionDetail,
  ManagerTeamSnippets,
  ManagerTeamSnippetSidebar,
  ManagerTeamSnippetFeed,
  TeamReportPanel,
  CustomReportLayout,
  CustomReportResult,
  ReportField,
  ReportLine,
  ReportLineText,
  ReportOrderList,
  ReportPickCards,
  ReportBlock,
  ReportFold,
  ReportFolds,
  ReportSections,
  MANAGER_STATUS_COLORS,
} from './manager/index.js';
// 구성원 프로필 창 공용 부품 — 조직도 ProfileModal · 매니저 ManagerProfileModal 이 같이 쓴다 (Figma 17873:33194)
export * from './profile/index.js';
export {
  LeaveAnnualCard,
  LeaveTiles,
  LeaveSheet,
  LeaveSheetPart,
  LeaveNameFold,
  LeaveDateMonths,
  LeaveSectionCard,
  LeaveCardSection,
  LeaveCardHead,
  LeaveSectionHead,
  LeaveCardFoot,
  LeaveToolbar,
  LeaveCount,
  LeavePanelClose,
  LeavePanelHead,
  LeaveKeyValues,
  LeavePanelSection,
  LeavePanelLine,
  LeaveRejectNote,
  LeaveNoteLines,
  LeaveModalFootEnd,
  LeavePlanCard,
  LeavePlanGroup,
  LeaveHeadActions,
  LeaveScopeNotice,
  LeaveCalendarGuide,
  LeaveWho,
} from './leave/index.js';

// Admin
export { AdminDashboardCanvas, AdminStartChecklist } from './admin/index.js';
export { AdminEmployeesCanvas } from './admin/index.js';
export {
  AdminOffboardingCanvas,
  ADMIN_OFFBOARDING_DEFAULT_LABELS,
  offboardingCanRun,
} from './admin/index.js';
/* ⛔ `AdminEmployeeSheetCanvas` 폐기 (PW-576). 기록 창 셋만 살아남았다 — 아래. */
export { HrProfileModal, HrProfileInline, SalaryHistoryModal, flushSalaryPending, CeoConfirmModal } from './admin/index.js';
export { OrgTreePicker, OrgPathLabel } from './admin/index.js';
export { SquadPicker, SquadCell, SQUAD_GROUPS, isVisibleSquadStatus } from './admin/index.js';
export {
  buildOrgTree,
  matchesOrgSubtree,
  ORG_PATH_SEP,
  ORG_FILTER_UNASSIGNED,
} from './admin/index.js';
export { AdminRbacCanvas, AdminOkrGrantPanel, AdminSquadGrantPanel } from './admin/index.js';
export { AdminTeamCanvas } from './admin/index.js';
export { TeamIcon } from './admin/index.js';
export { OrgSnapshotCanvas, AppointmentHistoryPanel, AppointmentBulkPanel, turnoverTable } from './admin/index.js';
export { AdminNotificationsCanvas } from './admin/index.js';
export { AdminIntegrationsCanvas } from './admin/index.js';
export { AdminAiPromptsCanvas } from './admin/index.js';
export { BillingOverviewCanvas } from './admin/index.js';
export { BillingPlansCanvas } from './admin/index.js';
export { BillingCheckoutCanvas } from './admin/index.js';
export { BillingSeatAddCanvas } from './admin/index.js';
export { BillingMethodsCanvas } from './admin/index.js';
export { BillingHistoryCanvas } from './admin/index.js';
export { BillingSettingsCanvas } from './admin/index.js';
export { BillingContactSalesCanvas } from './admin/index.js';
export { BillingDepositCanvas, BILLING_DEPOSIT_LABELS } from './admin/index.js';
export {
  TierGate,
  UpsellCard,
  UpsellScreen,
  UpsellSkeleton,
  SuspendedNoticeCard,
  SuspendedNoticeDialog,
  LockBadge,
  FEATURE_TIER,
  TIER_RANK,
  isAccessible,
} from './admin/index.js';

// 내 설정
export { MySettingsCanvas, PreferenceConsentModal } from './settings/index.js';

// 조직 변경 승인 — 승인자 화면 (PW-2597)
export { OrgChangeApprovalCanvas } from './orgchange/index.js';

// Notifications (알림 센터)
export { NotificationCenterCanvas } from './notifications/index.js';

// 고객지원 (문의하기 · 내 문의) — PW-1129
export {
  SupportTopNav,
  SupportNewCanvas,
  SupportMyCanvas,
  SupportHelpCanvas,
  MarkdownBody,
  parseMarkdown,
  isSafeHref,
} from './support/index.js';

// 내 프로필 (읽기 전용 표출, `/me`)
export { MyProfileCanvas } from './myprofile/index.js';

// Eval cycle (성과 평가)
export { default as EvalCycleHrCanvas, EVAL_CYCLE_HR_DEFAULT_LABELS } from './eval/EvalCycleHrCanvas.jsx';
export { default as EvalCycleWizard } from './eval/EvalCycleWizard.jsx';
export { default as EvalCycleExcludedCanvas } from './eval/EvalCycleExcludedCanvas.jsx';
export { ExclusionReasonCard } from './eval/EvalCycleExcludedCanvas.jsx';
export { default as EvalMyHomeCanvas } from './eval/EvalMyHomeCanvas.jsx';
// PW-534 — 오픈 뒤 대상자 제외의 사유 입력 창 (정책 §5.3.6)
export { default as EvalExcludeReasonModal } from './eval/EvalExcludeReasonModal.jsx';
export { default as EvalReminderDispatchLog } from './eval/EvalReminderDispatchLog.jsx';
export { default as EvalStageRoster } from './eval/EvalStageRoster.jsx';
export { default as EvalPeerHrConfirmDetail } from './eval/EvalPeerHrConfirmDetail.jsx';
export { default as EvalCycleMemberCanvas } from './eval/EvalCycleMemberCanvas.jsx';
export { default as EvalCyclePeerConfirmCanvas } from './eval/EvalCyclePeerConfirmCanvas.jsx';
export { default as EvalCycleLeaderCanvas } from './eval/EvalCycleLeaderCanvas.jsx';
// 하향 리뷰 창 둘 · 근거 지표 띠 (design-agent screens/eval/downward-review.html · 2026-12-09)
export { default as EvalLeaderSelfReviewModal } from './eval/EvalLeaderSelfReviewModal.jsx';
export { default as EvalLeaderObjectionConfirmModal } from './eval/EvalLeaderObjectionConfirmModal.jsx';
export { default as EvalLeaderEvidenceStrip } from './eval/EvalLeaderEvidenceStrip.jsx';
export { default as EvalLeaderPeerOriginalModal } from './eval/EvalLeaderPeerOriginalModal.jsx';
export { default as EvalLeaderSubmittedReviewPanel } from './eval/EvalLeaderSubmittedReviewPanel.jsx';
// 매니저 「팀 평가 관리 › 평가 현황」 (design-agent screens/eval/team-status.html · 2026-12-09)
export { default as EvalTeamStatusCanvas } from './eval/EvalTeamStatusCanvas.jsx';
// 매니저 「팀 평가 관리 › 동료리뷰어 승인」 (design-agent screens/eval/peer-approval.html · 2026-12-09)
export { default as EvalPeerApprovalCanvas } from './eval/EvalPeerApprovalCanvas.jsx';
export { default as EvalCycleSummaryCanvas } from './eval/EvalCycleSummaryCanvas.jsx';
// PW-3750 · PW-3743 — 캘리브레이션 탭 첫 화면 사이클 박스 목록
export { default as CalibCycleBoxes } from './eval/CalibCycleBoxes.jsx';
export { default as EvalCycleReportCanvas } from './eval/EvalCycleReportCanvas.jsx';
export { default as EvalReportReviewCanvas } from './eval/EvalReportReviewCanvas.jsx';
export { default as EvalExternalDataCanvas } from './eval/EvalExternalDataCanvas.jsx';
export { default as EvalTemplateLibraryCanvas } from './eval/EvalTemplateLibraryCanvas.jsx';
export { default as EvalTemplatePreviewPanel } from './eval/EvalTemplatePreviewPanel.jsx';
export { default as EvalTemplateDuplicateModal } from './eval/EvalTemplateDuplicateModal.jsx';
// 매니저 「팀 평가 관리 › 리포트 검수」 — 조직장 1차 검수 목록+리포트 2단 (design-agent screens/eval/team-report-review.html · 2026-12-09)
export { default as EvalTeamReportReviewCanvas } from './eval/EvalTeamReportReviewCanvas.jsx';
export { default as EvalMemberObjectionWorkspace } from './eval/EvalMemberObjectionWorkspace.jsx';
export { default as EvalPeerVolunteerCanvas } from './eval/EvalPeerVolunteerCanvas.jsx';
export { default as EvalPeerNominateCanvas } from './eval/EvalPeerNominateCanvas.jsx';
export { default as EvalFeedbackCanvas } from './eval/EvalFeedbackCanvas.jsx';
export { default as EvalCycleMonitoringCanvas } from './eval/EvalCycleMonitoringCanvas.jsx';
export { default as EvalCycleManageCanvas } from './eval/EvalCycleManageCanvas.jsx';
export { default as EvalCycleReportSettings } from './eval/EvalCycleReportSettings.jsx';
export { default as EvalCycleTeamCalibrationCanvas } from './eval/EvalCycleTeamCalibrationCanvas.jsx';
export { default as EvalTeamCommitteeCanvas } from './eval/EvalTeamCommitteeCanvas.jsx';
export { default as EvalPastCycleBox, EvalPastCycleList } from './eval/EvalPastCycleBox.jsx';
export { default as EvalCyclePeerTasksCanvas, EvalReviewTaskList } from './eval/EvalCyclePeerTasksCanvas.jsx';
// [2026-12-09 원본 peer-review.html] 리뷰 작성 머리의 대상 줄 · 오른쪽 «내가 주는 동료 리뷰» 칸
export { default as EvalReviewTargetRow } from './eval/EvalReviewTargetRow.jsx';
export { default as EvalPeerGivingList } from './eval/EvalPeerGivingList.jsx';
export { default as EvalPeerQueueCard } from './eval/EvalPeerQueueCard.jsx';
// [2026-12-09 원본 excluded--inquiry-manager/hr] 평가 제외 화면의 문의 창
export { default as EvalExclusionInquiryModal } from './eval/EvalExclusionInquiryModal.jsx';
export { default as EvalUpwardReviewCanvas, EvalTargetCard } from './eval/EvalUpwardReviewCanvas.jsx';
export { default as EvalFeedbackHrCanvas } from './eval/EvalFeedbackHrCanvas.jsx';
export { default as EvalFeedbackComposeCanvas } from './eval/EvalFeedbackComposeCanvas.jsx';
// 수시 피드백 시안 맞춤(2026-12-09) — OKR 컨텍스트 목록 · 스레드 옆 패널 · 셸 머리 도구
export { default as FeedbackOkrLists } from './eval/FeedbackOkrLists.jsx';
export { default as FeedbackThreadPanel } from './eval/FeedbackThreadPanel.jsx';
export { default as EvalShellHeadTools } from './eval/EvalShellHeadTools.jsx';
export { default as EvalShellNav } from './eval/EvalShellNav.jsx';
// [PW-527] 마법사 2단계와 「평가 템플릿」 화면이 **나눠 쓰는** 부품 둘.
// 항목 설정판(척도·선택지·가이드·공개 범위)과 평가지 렌더는 한 곳에서만 정의한다 —
// 같은 판이 두 화면에 각각 생기면 다음에 한쪽만 고쳐져 갈라진다 (정책 §6.2·§6.3).
export { default as EvalTemplateItemSettings } from './eval/EvalTemplateItemSettings.jsx';
export { default as EvalSheetBody } from './eval/EvalSheetBody.jsx';
export {
  EvalTemplateAddRow,
  EvalTemplateGradeFoot,
  EvalTemplateGradeRows,
  EvalTemplateItemRow,
  ReorderHandle,
} from './eval/EvalTemplateBuilder.jsx';
// PW-1971 — 등급·항목 줄 순서를 ⋮⋮ 손잡이 하나로 바꾸는 조작(마우스·↑/↓·터치). 세 화면이 같은 것을 쓴다.
export { useHandleReorder, reorderedIndex } from './eval/useHandleReorder.js';
// PW-2094 등급 체계 저장 전 판정(빈 이름·겹친 이름·2~10개·비율 합) — 세 화면이 같은 것을 쓴다.
export {
  TEMPLATE_MAX_GRADES,
  TEMPLATE_MIN_GRADES,
  isTemplateGradeInvalid,
  templateGradeIssues,
  templateGradeRatioSum,
} from './eval/evalTemplateGradeRules.js';
// PW-1840 등급별 기대 키워드 — 칸의 글 ↔ 서버 배열. 템플릿을 저장하는 세 화면이 같은 것을 쓴다.
export {
  MAX_GRADE_KEYWORDS,
  formatGradeKeywords,
  gradeKeywordsForSave,
  parseGradeKeywords,
} from './eval/evalGradeKeywords.js';
// [PW-602 ③④] 평가지 안의 «글» 을 그리는 유일한 렌더러 — 설명 항목 본문과 항목 가이드
// 문구가 같은 필드라 부분집합·정화도 한 벌만 둔다 (정책 §5.11-D·§5.11-F).
export { default as EvalNoteBlock, EvalMarkdownLite } from './eval/EvalNoteBlock.jsx';
export {
  DEFAULT_DISCLOSURE,
  SELF_DISCLOSURE_AUDIENCE_IDS,
  selfDisclosureFrom,
  toggleSelfAudience,
  DEFAULT_SCALE_MAX,
  NOTE_KIND,
  QUESTION_KIND,
  QUESTION_TYPES,
  SCALE_MAX_MAX,
  SCALE_MAX_MIN,
  clampScaleMax,
  filledOptions,
  isNoteItem,
  questionItems,
  scaleMaxOf,
} from './eval/evalTemplateItemModel.js';

export { AiDraftLifecycleProvider } from './shared/AiDraftLifecycle.jsx';
export { useAiDraftLifecycle } from './shared/useAiDraftLifecycle.js';
export { default as OnbHelpVideos } from './onboarding/OnbHelpVideos.jsx';
// 로그인 화면 (Figma 17767:40732) — 회사 홈페이지 [로그인] 이 연다
export {
  LoginShell,
  LoginCanvas,
  SignupEntryCanvas,
  SignupVerifyCanvas,
  SignupAccountCanvas,
  SignupCompanyCanvas,
  SignupPendingCanvas,
  SignupResultCanvas,
  SignupInviteCanvas,
  SignupIntegrationsCanvas,
  SignupPersonalityCanvas,
  SignupCompleteCanvas,
  PasswordResetCanvas,
  SIGNUP_LABELS,
  DEFAULT_SIGNUP_STEPS,
} from './login/index.js';
// 어드민 브로드캐스트 공지 바 (Figma 17816:26924 일반 · 17816:26435 경고/장애) — 화면 맨 위 한 줄. 스타일은 broadcast.css
export { BroadcastBar, BROADCAST_KINDS, BROADCAST_BAR_HEIGHT } from './broadcast/index.js';
// 특별 안내 창(서비스 이름 변경 · Figma 18043:57514) — WebGL 파장이 창 전체를 훑으며 그림이 바뀌고 글이 드러난다. 스타일은 broadcast.css
export { BrandNoticeModal, BrandNoticeText, createWaveTransition } from './broadcast/index.js';
