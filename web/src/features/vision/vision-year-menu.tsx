import { Button, Menu } from '@mikairo/ui';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useVisionYears } from '@/features/vision/use-vision';

/**
 * The year on screen and the menu that changes it: the next one and the current one, which can be
 * planned (R32), and the earlier ones with a vision, which are only read.
 */
export function VisionYearMenu({
  year,
  current,
  online,
  onYear,
}: {
  year: number;
  current: number;
  online: boolean;
  onYear: (year: number) => void;
}) {
  const { t } = useTranslation('vision');
  const known = useVisionYears(online);
  const years = [...new Set([current + 1, current, year, ...known])].sort((a, b) => b - a);
  const labelOf = (item: number) =>
    item === current + 1
      ? t('year.next', { year: item })
      : item === current
        ? t('year.current', { year: item })
        : String(item);
  return (
    <Menu
      label={t('year.label')}
      items={years.map((item) => ({
        value: String(item),
        label: labelOf(item),
        ...(item === year ? { icon: Check } : {}),
        onSelect: () => onYear(item),
      }))}
      trigger={
        <Button type="button" variant="secondary" menu aria-label={t('year.open', { year })}>
          {String(year)}
        </Button>
      }
    />
  );
}
