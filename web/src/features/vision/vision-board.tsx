import { Button, EmptyState, ObjectiveCard, Stack, Text, VisionCover } from '@mikairo/ui';
import { Pencil, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { PRIORITIES } from '@/features/vision/objective-draft';
import type { Vision } from '@/features/vision/use-vision';
import { matchesBoard, type VisionFilters } from '@/features/vision/filter-matches';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import type { LocalDate } from '@/shared/lib/dates';

const daysUntil = (date: LocalDate, today: LocalDate) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

/** The cover and the objectives of a year, from what matters most to what matters least. */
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
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const { year } = vision;
  const starts = daysUntil(`${year}-01-01`, today);
  const left = daysUntil(`${year + 1}-01-01`, today);
  const shown = vision.objectives
    .filter((objective) => matchesBoard(objective, filters))
    .sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));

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
          <Stack as="ul" columns={2} gap={4} aria-label={t('board.list')}>
            {shown.map((objective) => {
              const figure = text.figure(objective);
              const [image] = objective.images;
              return (
                <ObjectiveCard
                  key={objective.id}
                  as="li"
                  headingLevel={3}
                  area={areaOf(objective.area)}
                  title={objective.title}
                  link={<Link to={`/vision/objectives/${objective.id}`} />}
                  priority={objective.priority}
                  {...(image ? { image: image.url } : {})}
                  {...(figure ? { figure } : {})}
                  progress={objective.progress_pct}
                  expected={objective.status === 'planned' ? 0 : objective.expected_pct}
                  progressText={text.pace(objective)}
                  status={objective.status === 'planned' ? 'active' : objective.status}
                  statusLabel={t(`status.${objective.status}`)}
                />
              );
            })}
          </Stack>
        </>
      )}
    </Stack>
  );
}
