import { useMemo } from 'react';
import RosterTable from '../shared/RosterTable.jsx';
import Button from '../shared/Button.jsx';
import Select from '../shared/Select.jsx';
import { PlusGlyph } from '../shared/lineIcons.jsx';

/**
 * EvalExternalDataCanvas — 어드민 「외부 데이터」 목록 화면 (hr 정책 §10 외부 평가 데이터).
 *
 * 원본: design-agent `screens/eval/external-data.html` 의 목록 단계(`?step=list`) — 업로드 이력은 전폭 표 한 패널,
 * 연동 설정은 좁은 묶음 상자(키트 `.panel` · `.table--dense` · `.group` · `.narrow`). PLAN §3-E `external-data.html`.
 * 가져오기 단계(업로드 → 매핑 → 미리보기)와 통합 대시보드는 아직 옮기지 않았다 — [평가 데이터 가져오기] ·
 * [대시보드 보기]는 콜백만 부른다.
 *
 * 순수 컴포넌트: 값은 모두 props 로 받는다(데모 값 없음).
 *
 * @param {Array}    props.uploads   [{ id, period, source, memberCount, uploadedAt }] — 업로드 이력(최근 것 먼저)
 * @param {object}   props.settings  { matchKey, matchKeyOptions:[{value,label}], nameFormat, nameFormatOptions:[{value,label}] }
 * @param {Function} [props.onImport]        [평가 데이터 가져오기] — 없으면 버튼을 그리지 않는다
 * @param {Function} [props.onOpenDashboard] (uploadId) => void — [대시보드 보기]
 * @param {Function} [props.onChangeSetting] (key: 'matchKey'|'nameFormat', value) => void — 없으면 선택칸이 잠긴다
 * @param {object}   [props.labels]
 */
const DEFAULT_LABELS = {
  title: '외부 평가 데이터',
  meta: '외부 성과 관리 도구의 평가 결과를 업로드하여 추이를 시각화합니다',
  importBtn: '평가 데이터 가져오기',
  colPeriod: '기간',
  colSource: '출처',
  colCount: '구성원',
  colUploaded: '업로드',
  countUnit: '명',
  openDashboard: '대시보드 보기',
  emptyTitle: '아직 가져온 평가 데이터가 없습니다',
  emptyBody: '외부 도구(레몬베이스 등)에서 내보낸 CSV/XLSX 파일을 업로드하세요',
  settingsTitle: '연동 설정',
  matchKeyLabel: '구성원 식별 키값',
  matchKeyNote: '업로드 파일과 PALBIT 구성원 매칭 기준',
  nameFormatLabel: '구성원 표시 이름 형식',
  nameFormatNote: '목록·대시보드 표시명',
};

export default function EvalExternalDataCanvas({
  uploads = [],
  settings = null,
  onImport,
  onOpenDashboard,
  onChangeSetting,
  labels,
}) {
  const L = useMemo(() => ({ ...DEFAULT_LABELS, ...(labels || {}) }), [labels]);
  const settingRows = settings
    ? [
        { key: 'matchKey', label: L.matchKeyLabel, note: L.matchKeyNote, value: settings.matchKey, options: settings.matchKeyOptions ?? [] },
        { key: 'nameFormat', label: L.nameFormatLabel, note: L.nameFormatNote, value: settings.nameFormat, options: settings.nameFormatOptions ?? [] },
      ]
    : [];

  return (
    <div className="evc-root" data-testid="evx-root">
      <div className="evx-stack">
        <section className="evx-panel" data-testid="evx-history">
          <div className="evx-panel-head">
            <h2 className="evx-panel-title">{L.title}</h2>
            <span className="evx-panel-meta">{L.meta}</span>
            {onImport && (
              <span className="evx-panel-tools">
                {/* 원본은 화면 머리 오른쪽(eval-nav 행동 칸)에 둔다 — 이 캔버스는 셸 머리에 손이 닿지 않아 패널 머리에 둔다 */}
                <Button variant="primary" size="sm" onClick={() => onImport()} data-testid="evx-import">
                  <PlusGlyph size={16} />
                  {L.importBtn}
                </Button>
              </span>
            )}
          </div>
          {uploads.length === 0 ? (
            <div className="evx-fill" data-testid="evx-empty">
              <p className="evx-fill-title">{L.emptyTitle}</p>
              <p className="evx-fill-body">{L.emptyBody}</p>
              {onImport && (
                <Button variant="secondary" size="sm" onClick={() => onImport()} data-testid="evx-empty-import">
                  {L.importBtn}
                </Button>
              )}
            </div>
          ) : (
            <RosterTable
              fixed
              nowrap
              className="evx-table-wrap"
              tableClassName="evx-table"
              rows={uploads}
              rowKey={(r) => r.id}
              columns={[
                { key: 'period', header: L.colPeriod, render: (r) => <span className="evx-period">{r.period}</span> },
                { key: 'source', header: L.colSource, width: 160 },
                { key: 'count', header: L.colCount, width: 100, align: 'right', render: (r) => `${r.memberCount}${L.countUnit}` },
                { key: 'uploadedAt', header: L.colUploaded, width: 140 },
                {
                  key: 'action',
                  header: '',
                  width: 148,
                  align: 'right',
                  render: (r) => (
                    <Button variant="ghost" size="sm" onClick={() => onOpenDashboard?.(r.id)} data-testid={`evx-open-${r.id}`}>
                      {L.openDashboard}
                    </Button>
                  ),
                },
              ]}
              renderCell={(r, col) => r[col.key]}
            />
          )}
        </section>

        {settings && (
          <section className="evx-panel evx-narrow" data-testid="evx-settings">
            <div className="evx-panel-head">
              <h2 className="evx-panel-title">{L.settingsTitle}</h2>
            </div>
            <div className="evx-set">
              <div className="evx-group">
                {settingRows.map((s) => (
                  <div className="evx-group-row" key={s.key}>
                    <span className="evx-set-label">
                      <span className="evx-set-name">
                        {s.label} <span className="evx-required" aria-hidden="true">*</span>
                      </span>
                      <span className="evx-set-note">{s.note}</span>
                    </span>
                    <Select
                      className="dp-input dp-select evx-select"
                      value={s.value ?? ''}
                      disabled={!onChangeSetting}
                      onChange={(e) => onChangeSetting?.(s.key, e.target.value)}
                      options={s.options}
                      data-testid={`evx-setting-${s.key}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
