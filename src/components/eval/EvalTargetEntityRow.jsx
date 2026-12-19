import { EntitySwatch } from '../orgchart/EntityParts.jsx';
import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import Radio from '../shared/Radio.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import { LockKeyholeSquareGlyph } from '../shared/lineIcons.jsx';

/**
 * 4 대상자 단계 맨 위 «대상 법인» 줄 (pivit-work PW-3945 · HR 정책 §5.5.12).
 *
 * 틀은 바로 아래 «제외 조건» 카드(`.evc-excl-block`)와 같다. 법인이 둘 이상인 회사에서만 부르는 쪽이 그린다.
 */
export default function EvalTargetEntityRow({
  labels: L,
  name,
  list,
  counts,
  isAll,
  pickedIds,
  gone = false,
  locked = false,
  loading = false,
  error = false,
  onReload,
  onModeChange,
  onToggle,
}) {
  const names = list.filter((e) => pickedIds.includes(e.id)).map((e) => e.name);
  const labelId = `${name}-label`;
  return (
    <div className="evc-excl-block evc-tgt-entity" data-testid="evc-wiz-entity">
      <span className="evc-field-label" id={labelId}>{L.targetEntityLabel}</span>
      {locked ? (
        <>
          <p className="evc-tgt-entity-locked" data-testid="evc-wiz-entity-locked">
            <b>{isAll ? L.targetEntityAll : names.join(' · ')}</b>
            <span>
              <LockKeyholeSquareGlyph size={12} /> {L.targetEntityLocked}
            </span>
          </p>
          <p className="evc-wiz-hint">{L.targetEntityLockedHint}</p>
        </>
      ) : (
        <>
          <div className="evc-tgt-entity-modes" role="radiogroup" aria-labelledby={labelId}>
            <Radio
              name={name}
              value="all"
              checked={isAll}
              disabled={loading || error}
              onChange={() => onModeChange('all')}
              label={L.targetEntityAll}
              data-testid="evc-wiz-entity-all"
            />
            <Radio
              name={name}
              value="pick"
              checked={!isAll}
              disabled={loading || error}
              onChange={() => onModeChange('pick')}
              label={L.targetEntityPick}
              data-testid="evc-wiz-entity-pick"
            />
          </div>
          {loading && (
            <div className="evc-tgt-entity-chips" data-testid="evc-wiz-entity-skeleton">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} width={112} height={24} radius="var(--radius-full)" />
              ))}
            </div>
          )}
          {!loading && !error && !isAll && (
            <div className="evc-tgt-entity-chips" role="group" aria-labelledby={labelId}>
              {list.map((e) => (
                <Chip
                  key={e.id}
                  selected={pickedIds.includes(e.id)}
                  onClick={() => onToggle(e.id)}
                  icon={<EntitySwatch color={e.color} />}
                  title={e.name}
                  data-testid={`evc-wiz-entity-chip-${e.id}`}
                >
                  {e.shortName} {L.targetEntityCount.replace('{{count}}', String(counts[e.id] ?? 0))}
                </Chip>
              ))}
            </div>
          )}
          {!loading && !error && !isAll && pickedIds.length === 0 && (
            <p className="evc-wiz-warn" role="status" data-testid="evc-wiz-entity-empty">
              {L.targetEntityPickOne}
            </p>
          )}
          {gone && (
            <p className="evc-wiz-hint" role="status" data-testid="evc-wiz-entity-gone">
              {L.targetEntityGone}
            </p>
          )}
        </>
      )}
      {error && (
        <div className="evc-wiz-committee-error" role="status" data-testid="evc-wiz-entity-error">
          <span>{L.targetEntityLoadError}</span>
          {onReload && (
            <Button
              className="evc-wiz-committee-retry"
              onClick={onReload}
              data-testid="evc-wiz-entity-retry"
            >
              {L.wizardCommitteeRetry ?? '다시 시도'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
