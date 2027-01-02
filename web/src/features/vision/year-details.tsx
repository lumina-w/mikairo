import { DetailTable, Dialog, ListRow, PartsProvider, ProgressBar, Stack, Text } from '@mikairo/ui';
import { CalendarDays, CalendarRange, CircleDot, Ruler, Target } from 'lucide-react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { DetailDialog } from '@/features/today/detail/detail-dialog';
import type { OpenedObjective } from '@/features/vision/objective-link';
import type { Objective } from '@/features/vision/use-vision';
import { useYearText } from '@/features/vision/use-year-text';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import {
  halfIn,
  ownIn,
  partsOf,
  shareOfCheckpoint,
  type ShareTarget,
} from '@/features/vision/year-shares';
import type { LocalDate } from '@/shared/lib/dates';

interface DetailProps {
  today: LocalDate;
  /** The progress of each goal, by its id. */
  goals: ReadonlyMap<string, number>;
  onClose: () => void;
}

/** What an objective expects in a quarter, how much is done of it and its half-year. */
export function YearCellDialog({
  objective,
  quarter,
  today,
  goals,
  onClose,
}: DetailProps & { objective: Objective; quarter: number }) {
  const { t } = useTranslation('vision');
  const { areaOf } = useVisionAreas();
  const { percent, checkpointName } = useVisionText();
  const text = useYearText(today);
  const checkpoint = ownIn(objective, quarter);
  if (!checkpoint) return null;
  const half = halfIn(objective, quarter);
  const expected = text.expected(objective, checkpoint);
  const done = text.done(objective, checkpoint);
  const share = shareOfCheckpoint(objective, checkpoint, goals);
  return (
    <DetailDialog
      title={t('yearGrid.detail.title', {
        period: checkpointName(checkpoint),
        title: objective.title,
      })}
      path={[
        { label: t('title'), to: `/vision?year=${objective.year}&view=year` },
        {
          label: areaOf(objective.area).name,
          to: `${visionAreaPath(objective.area)}&year=${objective.year}`,
        },
      ]}
      detailTo={`/vision/objectives/${objective.id}`}
      detailLabel={t('measures.detail.objective')}
      onClose={onClose}
      tabs={[
        {
          value: 'quarter',
          label: checkpointName(checkpoint),
          panel: (
            <Stack gap={3}>
              {checkpoint.period_start <= today ? (
                <ProgressBar
                  label={t('yearGrid.detail.share')}
                  value={share}
                  max={100}
                  valueText={percent(share)}
                />
              ) : null}
              <Stack gap={1}>
                {expected ? (
                  <ListRow
                    icon={Target}
                    title={t('yearGrid.detail.expected')}
                    description={expected}
                  />
                ) : null}
                {done ? (
                  <ListRow
                    icon={Ruler}
                    title={t(
                      text.ended(checkpoint) ? 'yearGrid.detail.final' : 'yearGrid.detail.current',
                    )}
                    description={done}
                  />
                ) : null}
                <ListRow
                  icon={CircleDot}
                  title={t('yearGrid.detail.state')}
                  description={t(`yearGrid.state.${checkpoint.state}`)}
                />
                <ListRow
                  icon={CalendarDays}
                  title={t('yearGrid.detail.dates')}
                  description={t('yearGrid.detail.range', {
                    from: text.day(checkpoint.period_start),
                    to: text.day(checkpoint.period_end),
                  })}
                />
                {half ? (
                  <ListRow
                    icon={CalendarRange}
                    title={t('yearGrid.detail.half')}
                    description={text.hint(objective, half)}
                  />
                ) : null}
              </Stack>
            </Stack>
          ),
        },
      ]}
    />
  );
}

/** The objectives behind a percentage of the Year view, each one with its own, and their average. */
export function YearShareDialog({
  target,
  title,
  today,
  goals,
  onOpen,
  onClose,
}: DetailProps & {
  target: ShareTarget;
  title: string;
  /** Shows the summary of an objective, once this is closed. */
  onOpen: (objective: OpenedObjective) => void;
}) {
  const { t } = useTranslation('vision');
  const { figure, percent } = useVisionText();
  const text = useYearText(today);
  const parts = partsOf(target, goals);
  const inside = new Set(parts.map(({ objective }) => objective.id));
  const left = target.objectives.filter(({ id }) => !inside.has(id));
  const average = parts.reduce((sum, { share }) => sum + share, 0) / Math.max(parts.length, 1);
  return (
    // One table that scrolls whole, never split in pages.
    <PartsProvider words={undefined}>
      <Dialog open onClose={onClose} title={title} size="lg" closeLabel={t('dismiss')}>
        <Stack gap={3}>
          <Text as="p" tone="muted" variant="bodySm">
            {t(target.quarter ? 'yearGrid.share.how' : 'yearGrid.share.howYear')}
          </Text>
          <DetailTable
            caption={title}
            size="md"
            columns={[
              { id: 'objective', header: t('yearGrid.objective'), tone: 'strong' },
              { id: 'done', header: t('yearGrid.share.done'), tone: 'muted' },
              { id: 'share', header: t('yearGrid.share.percent'), align: 'end', width: 'fit' },
            ]}
            rows={parts.map(({ objective, checkpoint, share }) => ({
              id: objective.id,
              cells: {
                objective: {
                  items: [
                    {
                      id: objective.id,
                      text: objective.title,
                      onSelect: () => {
                        flushSync(onClose);
                        // The closed dialog gives the focus back first; the summary takes it after.
                        setTimeout(() => onOpen({ id: objective.id, title: objective.title }));
                      },
                    },
                  ],
                },
                done: checkpoint
                  ? text.hint(objective, checkpoint)
                  : (figure(objective) ?? t('yearGrid.share.noNumber')),
                share: percent(share),
              },
            }))}
            total={{
              id: 'average',
              cells: {
                objective: t('yearGrid.share.average'),
                done: t('board.count', { count: parts.length }),
                share: percent(average),
              },
            }}
          />
          {left.length > 0 ? (
            <Text as="p" tone="muted" variant="caption">
              {t('yearGrid.share.left', { titles: left.map((item) => item.title).join(', ') })}
            </Text>
          ) : null}
        </Stack>
      </Dialog>
    </PartsProvider>
  );
}
