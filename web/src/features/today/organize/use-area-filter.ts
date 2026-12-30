import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import type { OrganizeFilter } from '@/features/today/organize/organize';
import { areaColor } from '@/shared/lib/life-areas';

/** The filter by life area of a section of Today: every area, also the ones with nothing today. */
export function useAreaFilter<Item>(areaOf: (item: Item) => string): OrganizeFilter<Item> {
  const { t, i18n } = useTranslation('today');
  const locale = i18n.language;
  const tree = useLifeTree();
  return {
    id: 'area',
    label: t('filters.area'),
    allLabel: t('filters.allAreas'),
    countLabel: (count) => t('filters.areas', { count }),
    options: (tree.data ?? [])
      .map((area) => ({
        value: area.key as string,
        label: nameIn(area, locale),
        color: areaColor[area.key] ?? 'slate',
      }))
      .sort((a, b) => a.label.localeCompare(b.label, locale)),
    valueOf: areaOf,
  };
}
