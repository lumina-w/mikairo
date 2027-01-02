import { Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { type FiltersOfView, useVisionFilters } from '@/features/vision/use-vision-filters';
import { FilterChips } from '@/shared/filters/filters';

/**
 * How many objectives a view shows and its filters, as in Today and Calendar: the button, its
 * dropdowns and a chip for each value that is on, which takes it off.
 */
export function VisionFilterBar({ count, ...view }: FiltersOfView & { count: number }) {
  const { t } = useTranslation('vision');
  const { active, button, sheet } = useVisionFilters(view);
  return (
    <Stack gap={3}>
      <Stack direction="horizontal" justify="between" align="center" gap={3} wrap>
        <Text as="p" tone="muted">
          {t('board.count', { count })}
        </Text>
        {button}
      </Stack>
      <FilterChips active={active} value={view.filters} onChange={view.onFilters} />
      {sheet}
    </Stack>
  );
}
