/**
 * 명부 내보내기 범위 항목 계산 — `screen-admin-employees-export.policy.md §2-2`.
 *
 * 🔴 목록 뷰와 스프레드시트 뷰가 **같은 계산**을 쓴다(PW-411). 뷰마다 따로 세면 같은
 * 조직·같은 상태에서 서로 다른 캡션이 나오고, 어느 쪽이 맞는지는 받은 파일을 열어
 * 세어 보기 전에는 알 수 없다.
 *
 * 컴포넌트가 아닌 순수 함수라 `employeeExport.jsx` 와 파일을 나눈다 — 한 파일이
 * 컴포넌트와 상수를 함께 export 하면 Fast Refresh 가 꺼진다.
 */

/** `{count}`·`{columns}` 자리 채우기 — 라벨은 소비자(i18n)가 준다. */
export function fillExportCaption(tpl, vals) {
  return Object.entries(vals).reduce(
    (s, [k, v]) => s.split(`{${k}}`).join(String(v)),
    String(tpl || ''),
  );
}

/** 퇴사자 수 — 제출용 명부에 섞여 나가는 게 가장 흔한 사고다(E3). */
export function countTerminated(list) {
  return list.filter((r) => r.employmentStatus === 'terminated').length;
}

/**
 * 범위 드롭다운 항목 — 정책 §2-2.
 *
 * ②「선택한 N명」 은 **체크한 행이 있을 때만** 렌더된다. 행 체크박스가 없는 뷰
 * (목록 뷰)에서는 `selected` 를 주지 않으므로 항목 자체가 나오지 않는다 — 범위를
 * 만들려고 체크박스를 새로 넣지 않는다.
 *
 * @param labels        exportLabels (i18n)
 * @param viewRows      ① 대상 행(필터 적용 결과)
 * @param viewCount     ① 의 인원 — 지금 쪽의 줄만 받은 목록이 서버가 센 수를 준다(없으면 `viewRows` 수)
 * @param viewTerminated ① 가운데 퇴사자 수 — 위와 같다
 * @param allRows       ③ 대상 행(조직 전원)
 * @param columnCount   화면에 보이는 열 수
 * @param hasActiveFilter 필터·검색어가 하나라도 걸렸는가
 * @param salaryVisible 연봉 열이 보이는가
 * @param payVisible    보상 묶음 열이 하나라도 보이는가 — «연봉 포함» 대신 «보상 포함» (pivit-work PW-4306)
 * @param selectedRows  ② 대상 행. `null`·빈 배열이면 항목을 만들지 않는다
 * @param includeFull   「전체 필드」(④ · PW-1913) 항목을 넣는가 — 소비자(어드민 화면)가 켠다.
 *                      대상 행은 ① 과 같다(viewRows).
 * @param uploadForm    「업로드 양식 그대로」(⑤ · PW-2057) — `{ columnCount, compAllowed }` 를 주면 항목이
 *                      생긴다. 대상 행은 ① 과 같다(viewRows). 보상 열은 `compAllowed` 일 때만 실린다.
 *
 * 항목마다 `purpose`(용도 한 줄 · 정책 §2-2 「용도 줄」)를 싣는다 — 파일 기준이 여럿이라 어느 것을 받아야
 * 하는지가 메뉴에서 보여야 한다. 라벨에 문구가 없으면 줄을 그리지 않는다.
 */
export function buildExportItems({
  labels,
  viewRows,
  viewCount = viewRows.length,
  viewTerminated = countTerminated(viewRows),
  allRows,
  columnCount,
  hasActiveFilter,
  salaryVisible,
  payVisible = false,
  selectedRows = null,
  includeFull = false,
  uploadForm = null,
}) {
  const L = labels || {};
  const fill = fillExportCaption;
  const warnFor = (count) => (count > 0 ? fill(L.terminatedIncluded || '퇴사 {count}명 포함', { count }) : null);
  const warnOf = (list) => warnFor(countTerminated(list));
  const sensitive = payVisible ? (L.compIncluded || '보상 포함') : salaryVisible ? (L.salaryIncluded || '연봉 포함') : null;

  return [
    {
      id: 'view',
      label: L.scopeView || '현재 화면 그대로',
      purpose: L.purposeView || null,
      caption: fill(L.scopeViewCaption || '{count}명 · {columns}열', {
        count: viewCount,
        columns: columnCount,
      }) + (hasActiveFilter ? ` · ${L.filtered || '필터 적용됨'}` : ''),
      warn: warnFor(viewTerminated),
      sensitive,
    },
    ...(selectedRows && selectedRows.length > 0
      ? [{
        id: 'selected',
        label: fill(L.scopeSelected || '선택한 {count}명', { count: selectedRows.length }),
        purpose: L.purposeSelected || null,
        caption: fill(L.scopeSelectedCaption || '체크한 행만 · {columns}열', {
          columns: columnCount,
        }),
        warn: warnOf(selectedRows),
        sensitive,
      }]
      : []),
    {
      id: 'all',
      label: L.scopeAll || '전체 구성원 (표준 13열)',
      purpose: L.purposeAll || null,
      caption: fill(L.scopeAllCaption || '{count}명 · 필터·컬럼 설정 무시', {
        count: allRows.length,
      }),
      warn: warnOf(allRows),
      // ③ 은 연봉을 포함하지 않는다(§2-2 · E13) — 🔒 예고도 붙이지 않는다.
      sensitive: null,
    },
    /* ④ 전체 필드(§2-4 · PW-1913) — 화면 열 설정과 무관하게 인사 항목 전부. 열 «수»는 조직의
       선택 적용 항목에 따라 달라져 캡션에 숫자를 쓰지 않고, 라벨 «전체 필드 (N열)»의 N 은 소비자가 센 수로 채워 넘긴다(pivit-work PW-3631). 연봉은 누를 때마다
       확인 창에서 고르므로 🔒 예고를 붙인다. */
    ...(includeFull
      ? [{
        id: 'full',
        label: L.scopeFull || '전체 필드',
        purpose: L.purposeFull || null,
        caption: fill(L.scopeFullCaption || '{count}명 · 시트 106항목 전량 · 연봉·계좌·주민번호 포함', {
          count: viewCount,
        }),
        warn: warnFor(viewTerminated),
        sensitive: L.salaryOnConfirm || '민감 3종은 확인 후 선택',
      }]
      : []),
    /* ⑤ 업로드 양식 그대로(§2-5 · PW-2057) — 고쳐서 «CSV 업로드»로 다시 올리는 파일. 대상은 ① 과 같고 열은
       업로드 양식이다. 보상 열을 받을 수 있으면 누를 때마다 확인 창에서 고르므로 🔒 예고를 붙이고, 받을 수
       없으면 캡션에 «보상 열 없음»을 적는다. */
    ...(uploadForm
      ? [{
        id: 'upload_form',
        label: fill(L.scopeUpload || '업로드 양식 그대로 ({columns}열)', {
          columns: uploadForm.columnCount,
        }),
        purpose: L.purposeUpload || null,
        caption: fill(L.scopeUploadCaption || '{count}명 · 업로드 양식 열', {
          count: viewCount,
        }) + (uploadForm.compAllowed ? '' : ` · ${L.compExcluded || '보상 열 없음'}`),
        warn: warnFor(viewTerminated),
        sensitive: uploadForm.compAllowed ? (L.compIncluded || '보상 포함') : null,
      }]
      : []),
  ];
}
