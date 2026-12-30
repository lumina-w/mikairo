import { Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { byOrder } from '@/features/vision/board-order';
import type { Vision } from '@/features/vision/use-vision';
import { matchesBoard, type VisionFilters } from '@/features/vision/filter-matches';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { VisionColumns } from '@/features/vision/vision-columns';

/** The objectives of a year, in the columns the person moves them through. */
export function VisionBoard({
  vision,
  attention,
  editable,
  online,
  filters,
  onFilters,
}: {
  vision: Vision;
  /** The objectives that need a decision, for their filter. */
  attention: ReadonlySet<string>;
  editable: boolean;
  online: boolean;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
}) {
  const { t } = useTranslation('vision');
  const shown = vision.objectives
    .filter((objective) => matchesBoard(objective, filters, attention))
    .sort(byOrder);

  return (
    <Stack gap={5}>
      <VisionFilterBar
        view="board"
        year={vision.year}
        count={shown.length}
        filters={filters}
        onFilters={onFilters}
      />
      {shown.length === 0 ? <Text tone="muted">{t('board.noneMatches')}</Text> : null}
      <VisionColumns
        // A phone shows one column at a time: another status starts at its own.
        key={filters.board?.join()}
        vision={vision}
        objectives={shown}
        editable={editable}
        online={online}
      />
    </Stack>
  );
}
