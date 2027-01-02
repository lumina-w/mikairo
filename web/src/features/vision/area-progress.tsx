import { BarList, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import type { VisionOverview } from '@/features/vision/use-vision';
import { useVisionAreas } from '@/features/vision/vision-format';

/**
 * How far each area of the year is, with a mark where it should be by now. An area without an
 * objective that can be measured yet has no bar.
 */
export function AreaProgress({ areas }: { areas: VisionOverview['areas'] }) {
  const { t, i18n } = useTranslation('vision');
  const { areaOf } = useVisionAreas();
  const items = areas.flatMap(({ area, progress_pct: value, expected_pct: expected }) => {
    if (value === null) return [];
    const { name, color } = areaOf(area);
    return [
      { id: area, label: name, color, value, ...(expected === null ? {} : { minimum: expected }) },
    ];
  });
  if (items.length === 0) return null;
  return (
    <Stack as="section" gap={2} aria-labelledby="vision-areas">
      <Text as="h2" id="vision-areas" variant="eyebrow" tone="muted">
        {t('overview.areaProgress')}
      </Text>
      <BarList
        label={t('overview.areaProgress')}
        locale={i18n.language}
        nameHeader={t('form.area')}
        valueHeader={t('overview.progress')}
        minimumHeader={t('overview.expectedMark')}
        items={items}
      />
    </Stack>
  );
}
