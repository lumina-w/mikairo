import {
  Button,
  type CollapsibleSectionFilter,
  type CollapsibleSectionProps,
  FilterSheet,
  Text,
} from '@mikairo/ui';
import { SlidersHorizontal } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  applyFilters,
  type ChosenValues,
  groupItems,
  type OrganizedGroup,
  type OrganizeFilter,
  type OrganizeGrouping,
  type OrganizeSort,
  sortItems,
} from '@/features/today/organize/organize';
import { useOrganizePreferences } from '@/features/today/organize/organize-preferences';
import type { TodaySectionId } from '@/features/today/section-state';

export interface OrganizeOptions<Item> {
  id: TodaySectionId;
  /** The title of the section. */
  title: string;
  items: readonly Item[];
  filters: readonly OrganizeFilter<Item>[];
  /** The first one is the default. */
  groupings: readonly OrganizeGrouping<Item>[];
  /** The first one is the default. */
  sorts: readonly OrganizeSort<Item>[];
  nameOf: (item: Item) => string;
  /** What shows when the filters leave nothing. */
  emptyText: string;
  /** The filters that are on when the page opens, such as the ones of its address. */
  initial?: ChosenValues;
}

export interface Organized<Item> {
  /** What is left after the filters, sorted and grouped. */
  groups: OrganizedGroup<Item>[];
  /** The `value` of the grouping in force. */
  grouping: string;
  /** How the items look, remembered on this device; nothing until the person chooses. */
  view: string | undefined;
  setView: (view: string) => void;
  /** Goes to the section. */
  section: Pick<CollapsibleSectionProps, 'action' | 'empty' | 'filters' | 'filtersLabel'> & {
    showAll: boolean;
  };
  /** The modal; it goes next to the section, not inside. */
  sheet: ReactElement;
}

/**
 * "Filter and organize" of a section of Today: its button, its modal, the chips of the filters that
 * are on and the resulting groups. The filters last while the page is open; the grouping and the
 * order are remembered on this device.
 */
export function useOrganize<Item>({
  id,
  title,
  items,
  filters,
  groupings,
  sorts,
  nameOf,
  emptyText,
  initial = {},
}: OrganizeOptions<Item>): Organized<Item> {
  const { t, i18n } = useTranslation('today');
  const locale = i18n.language;
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(initial);
  const [preferences, setPreferences] = useOrganizePreferences(id);
  const grouping = groupings.find(({ value }) => value === preferences.group) ?? groupings[0];
  const sort = sorts.find(({ value }) => value === preferences.sort) ?? sorts[0];

  // A value that is no longer an option, such as an objective that went away, filters nothing.
  const active = filters.flatMap((filter) =>
    filter.options
      .filter((option) => values[filter.id]?.includes(option.value))
      .map((option) => ({ filter, option })),
  );
  const chosen: ChosenValues = Object.fromEntries(
    filters.map(({ id: key }) => [
      key,
      active.filter(({ filter }) => filter.id === key).map(({ option }) => option.value),
    ]),
  );

  // Every chosen value counts: two areas and a status are 3, as many as the chips.
  const label = active.length
    ? t('organize.openCount', { count: active.length })
    : t('organize.open');
  const chips: CollapsibleSectionFilter[] = active.map(({ filter, option }) => {
    const names = { filter: filter.label, value: option.label };
    return {
      key: `${filter.id}-${option.value}`,
      label: t('organize.chip', names),
      removeLabel: t('organize.remove', names),
      onRemove: () =>
        setValues({
          ...chosen,
          [filter.id]: (chosen[filter.id] ?? []).filter((value) => value !== option.value),
        }),
    };
  });

  return {
    groups: groupItems(
      sortItems(applyFilters(items, filters, chosen), sort, nameOf, locale),
      grouping,
      locale,
    ),
    grouping: grouping?.value ?? 'none',
    view: preferences.view,
    setView: (view) => setPreferences({ view }),
    section: {
      // Every result of a filter shows, so nothing it found stays behind the button.
      showAll: active.length > 0,
      filters: chips,
      filtersLabel: t('organize.active'),
      empty: (
        <Text as="p" tone="muted">
          {emptyText}
        </Text>
      ),
      // One item has nothing to filter or organize, unless a filter is already on.
      ...(items.length > 1 || active.length > 0
        ? {
            action: (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={SlidersHorizontal}
                aria-label={t('organize.openOf', { label, section: title })}
                onClick={() => setOpen(true)}
              >
                {label}
              </Button>
            ),
          }
        : {}),
    },
    sheet: (
      <FilterSheet
        open={open}
        layout="dropdowns"
        title={t('organize.title', { section: title.toLocaleLowerCase(locale) })}
        applyLabel={t('organize.apply')}
        clearLabel={t('organize.clear')}
        closeLabel={t('organize.close')}
        filters={filters.map(({ id, label, allLabel, countLabel, options }) => ({
          id,
          label,
          allLabel,
          countLabel,
          options: [...options],
        }))}
        organize={[
          { id: 'group', label: t('organize.groupBy'), options: groupings },
          { id: 'sort', label: t('organize.sortBy'), options: sorts },
        ]}
        defaultValue={{
          ...Object.fromEntries(Object.entries(chosen).map(([key, list]) => [key, [...list]])),
          ...(grouping ? { group: [grouping.value] } : {}),
          ...(sort ? { sort: [sort.value] } : {}),
        }}
        onClose={() => setOpen(false)}
        onApply={({ group, sort: order, ...next }) => {
          setValues(next);
          setPreferences({
            ...(group?.[0] ? { group: group[0] } : {}),
            ...(order?.[0] ? { sort: order[0] } : {}),
          });
          setOpen(false);
        }}
      />
    ),
  };
}
