import { BarList, Card, ListRow, Stack, Text } from '@mikairo/ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useVisionOverview } from '@/features/vision/use-vision';
import { useOnline } from '@/shared/hooks/use-online';
import { formatPercent } from '@/shared/lib/format';
import { areaColor } from '@/shared/lib/life-areas';

/** How the vision of a year went, next to its yearly report; nothing for a year without one. */
export function ReportVision({
  year,
  areaName,
}: {
  year: number;
  areaName: (area: string) => string;
}) {
  const { t, i18n } = useTranslation('report');
  const locale = i18n.language;
  const titleId = useId();
  const overview = useVisionOverview(year, useOnline());
  if (!overview.data) return null;
  const { counts, areas, progress_pct: progress, expected_pct: expected } = overview.data;
  const started = counts.on_pace + counts.behind;
  if (started + counts.achieved + counts.planned === 0) return null;
  const items = areas.flatMap((area) =>
    area.progress_pct === null
      ? []
      : [
          {
            id: area.area,
            label: areaName(area.area),
            color: areaColor[area.area] ?? ('slate' as const),
            value: area.progress_pct,
          },
        ],
  );
  return (
    <Card as="section" aria-labelledby={titleId}>
      <Stack gap={3}>
        <Stack gap={1}>
          <Text id={titleId} as="h2" variant="title">
            {t('vision.title', { year })}
          </Text>
          <Text>
            {t('vision.pace', {
              progress: formatPercent(progress / 100, locale),
              expected: formatPercent(expected / 100, locale),
            })}
          </Text>
          <Text variant="bodySm" tone="muted">
            {[
              t('vision.achieved', { count: counts.achieved }),
              t('vision.started', { count: started }),
              t('vision.planned', { count: counts.planned }),
            ].join(' · ')}
          </Text>
        </Stack>
        {items.length > 0 ? (
          <BarList
            label={t('vision.areas', { year })}
            locale={locale}
            nameHeader={t('filters.area')}
            valueHeader={t('goals.progress')}
            items={items}
          />
        ) : null}
        <ListRow control="chevron" asChild title={t('vision.open')}>
          <Link to={`/vision?year=${year}`} />
        </ListRow>
      </Stack>
    </Card>
  );
}
