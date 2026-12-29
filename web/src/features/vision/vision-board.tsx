import { Button, EmptyState, Stack, Text, VisionCover } from '@mikairo/ui';
import { Pencil, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { byOrder } from '@/features/vision/board-order';
import type { Vision } from '@/features/vision/use-vision';
import { matchesBoard, type VisionFilters } from '@/features/vision/filter-matches';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { VisionColumns } from '@/features/vision/vision-columns';
import { useVisionText } from '@/features/vision/vision-format';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import type { LocalDate } from '@/shared/lib/dates';

const daysUntil = (date: LocalDate, today: LocalDate) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

/** The cover and the objectives of a year, in the columns the person moves them through. */
export function VisionBoard({
  vision,
  today,
  editable,
  online,
  filters,
  onFilters,
}: {
  vision: Vision;
  today: LocalDate;
  editable: boolean;
  online: boolean;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
}) {
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const text = useVisionText();
  const { year } = vision;
  const starts = daysUntil(`${year}-01-01`, today);
  const left = daysUntil(`${year + 1}-01-01`, today);
  const shown = vision.objectives
    .filter((objective) => matchesBoard(objective, filters))
    .sort(byOrder);

  return (
    <Stack gap={5}>
      <VisionCover
        title={t('cover.title', { year })}
        {...(vision.phrase ? { phrase: vision.phrase } : {})}
        {...(vision.cover_url ? { image: vision.cover_url } : {})}
        {...(starts > 0
          ? { detail: t('cover.startsIn', { count: starts }) }
          : left > 0
            ? { detail: t('cover.daysLeft', { count: left }) }
            : {})}
        progress={vision.progress_pct}
        progressLabel={t('cover.progressLabel')}
        progressText={t('cover.progress', { progress: text.percent(vision.progress_pct) })}
        actions={
          editable ? (
            <Stack direction="horizontal">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Pencil}
                {...blockedBy(online ? undefined : t('offlineReason'))}
                onClick={() => openForm(`/vision/edit?year=${year}`)}
              >
                {t('cover.edit')}
              </Button>
            </Stack>
          ) : undefined
        }
      />
      {vision.objectives.length === 0 ? (
        <EmptyState
          illustration="empty-dashboard"
          title={t('board.emptyTitle')}
          action={
            editable ? (
              <Button
                type="button"
                icon={Plus}
                {...blockedBy(online ? undefined : t('offlineReason'))}
                onClick={() => openForm(`/vision/objectives/new?year=${year}`)}
              >
                {t('board.add')}
              </Button>
            ) : null
          }
        >
          {t('board.emptyBody')}
        </EmptyState>
      ) : (
        <>
          <VisionFilterBar
            view="board"
            year={year}
            count={shown.length}
            filters={filters}
            onFilters={onFilters}
          />
          {shown.length === 0 ? <Text tone="muted">{t('board.noneMatches')}</Text> : null}
          <VisionColumns vision={vision} objectives={shown} editable={editable} online={online} />
        </>
      )}
    </Stack>
  );
}
