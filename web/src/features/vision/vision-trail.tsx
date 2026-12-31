import { Breadcrumb } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

export interface TrailStep {
  label: string;
  to: string;
}

/** Where a page of Vision sits: Vision, its year, then the steps given; the last one is the page. */
export function VisionTrail({ year, steps }: { year: number; steps: readonly TrailStep[] }) {
  const { t } = useTranslation('vision');
  const trail: TrailStep[] = [
    { label: t('title'), to: '/vision' },
    { label: String(year), to: `/vision?year=${year}` },
    ...steps,
  ];
  return (
    <Breadcrumb
      label={t('trail')}
      items={trail.map(({ label, to }, index) => ({
        label,
        link: <Link to={to} />,
        ...(index === trail.length - 1 ? { current: true } : {}),
      }))}
    />
  );
}
