import {
  Button,
  FilterSheet,
  type FilterSheetValue,
  MultiSelectField,
  type MultiSelectFieldOption,
  Stack,
} from '@mikairo/ui';
import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FILTER_KEYS, type FilterKey, type ReportFilters } from '@/features/reports/r29-group';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';

export interface ReportFilterChoice {
  key: FilterKey;
  options: Pick<MultiSelectFieldOption, 'color' | 'label' | 'value'>[];
}

interface ReportFiltersBarProps {
  /** The filters to show for some chosen values: a category only shows once it has an area. */
  choicesOf: (value: ReportFilters) => ReportFilterChoice[];
  value: ReportFilters;
  onChange: (value: ReportFilters) => void;
}

function toFilters(value: FilterSheetValue): ReportFilters {
  return Object.fromEntries(
    FILTER_KEYS.flatMap((key) => (value[key]?.length ? [[key, [...(value[key] ?? [])]]] : [])),
  );
}

/** One dropdown per filter: in a row on a desktop, in a sheet behind one button elsewhere (flow 17). */
export function ReportFiltersBar({ choicesOf, value, onChange }: ReportFiltersBarProps) {
  const { t } = useTranslation('report');
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [draft, setDraft] = useState<ReportFilters | null>(null);
  const count = FILTER_KEYS.reduce((total, key) => total + (value[key]?.length ?? 0), 0);
  const clear =
    count > 0 ? (
      <Button type="button" variant="ghost" onClick={() => onChange({})}>
        {t('filters.clear')}
      </Button>
    ) : null;
  const textsOf = (key: FilterKey) => ({
    label: t(`filters.${key}`),
    allLabel: t(key === 'polarity' || key === 'result' ? 'filters.all' : 'filters.allFeminine'),
    countLabel: (chosen: number) => t('filters.chosen', { count: chosen }),
  });

  if (desktop)
    return (
      <Stack
        direction="horizontal"
        gap={3}
        wrap
        align="end"
        role="group"
        aria-label={t('filters.title')}
      >
        {choicesOf(value).map(({ key, options }) => (
          <MultiSelectField
            key={key}
            {...textsOf(key)}
            options={options}
            value={value[key] ?? []}
            onValueChange={(next) => onChange({ ...value, [key]: next })}
          />
        ))}
        {clear}
      </Stack>
    );

  const chosen = draft ?? value;
  return (
    <Stack direction="horizontal" gap={2} wrap align="center">
      <Button
        type="button"
        variant="secondary"
        icon={SlidersHorizontal}
        onClick={() => setDraft(value)}
      >
        {count > 0 ? t('filters.open', { count }) : t('filters.open')}
      </Button>
      {clear}
      <FilterSheet
        open={draft !== null}
        layout="dropdowns"
        title={t('filters.title')}
        description={t('filters.description')}
        filters={choicesOf(chosen).map(({ key, options }) => ({
          id: key,
          ...textsOf(key),
          options,
        }))}
        value={chosen}
        onValueChange={(next) => setDraft(toFilters(next))}
        applyLabel={t('filters.apply')}
        clearLabel={t('filters.clear')}
        closeLabel={t('filters.close')}
        onApply={(next) => {
          onChange(toFilters(next));
          setDraft(null);
        }}
        onClose={() => setDraft(null)}
      />
    </Stack>
  );
}
