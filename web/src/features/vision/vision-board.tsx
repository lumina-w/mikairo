import { Chip, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { byOrder } from '@/features/vision/board-order';
import type { OpenedObjective } from '@/features/vision/objective-link';
import type { Vision } from '@/features/vision/use-vision';
import {
  isQuick,
  matchesBoard,
  QUICK_PARTS,
  type VisionFilters,
  withQuick,
} from '@/features/vision/filter-matches';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { ViewHelp } from '@/features/vision/view-help';
import { VisionColumns } from '@/features/vision/vision-columns';
import type { LocalDate } from '@/shared/lib/dates';

/** What the help explains, in order. */
const HELP = ['columns', 'pace', 'pending'] as const;

/** The objectives of a year, in the columns the person moves them through. */
export function VisionBoard({
  vision,
  attention,
  editable,
  today,
  online,
  filters,
  onFilters,
  onOpen,
}: {
  vision: Vision;
  /** The objectives that need a decision, for their filter. */
  attention: ReadonlySet<string>;
  editable: boolean;
  today: LocalDate;
  online: boolean;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
  /** Shows the summary of an objective. */
  onOpen: (objective: OpenedObjective) => void;
}) {
  const { t } = useTranslation('vision');
  const shown = vision.objectives
    .filter((objective) => matchesBoard(objective, filters, attention))
    .sort(byOrder);
  // Each one says how many it would show with the filters of the window.
  const quick = QUICK_PARTS.map((part) => ({
    part,
    selected: isQuick(filters, part),
    count: vision.objectives.filter((objective) =>
      matchesBoard(objective, withQuick(filters, part), attention),
    ).length,
  })).filter(({ count, selected }) => count > 0 || selected);

  return (
    <Stack gap={5}>
      <VisionFilterBar
        view="board"
        year={vision.year}
        count={shown.length}
        filters={filters}
        onFilters={onFilters}
      >
        {quick.length > 0 ? (
          <Stack direction="horizontal" gap={2} wrap role="group" aria-label={t('quick.label')}>
            {quick.map(({ part, selected, count }) => (
              <Chip
                key={part}
                size="sm"
                selected={selected}
                onSelectedChange={(on) => onFilters(withQuick(filters, on ? part : undefined))}
              >
                {t(`quick.${part}`, { count })}
              </Chip>
            ))}
          </Stack>
        ) : null}
      </VisionFilterBar>
      <ViewHelp
        title={t('board.help.title')}
        items={HELP.map((part) => ({
          title: t(`board.help.${part}`),
          text: t(`board.help.${part}Text`),
        }))}
      />
      {shown.length === 0 ? <Text tone="muted">{t('board.noneMatches')}</Text> : null}
      <VisionColumns
        // A phone shows one column at a time: another status starts at its own.
        key={filters.board?.join()}
        vision={vision}
        objectives={shown}
        editable={editable}
        today={today}
        online={online}
        onOpen={onOpen}
      />
    </Stack>
  );
}
