import {
  Button,
  ChipGroup,
  type ChipGroupOption,
  FilterSheet,
  type FilterSheetFilter,
  type FilterSheetValue,
  Stack,
} from '@mikairo/ui';
import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FILTER_KEYS, type FilterKey, type ReportFilters } from '@/features/reports/r29-group';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';

export interface ReportFilterChoice {
  key: FilterKey;
  options: ChipGroupOption[];
}

interface ReportFiltersBarProps {
  choices: readonly ReportFilterChoice[];
  value: ReportFilters;
  onChange: (value: ReportFilters) => void;
}

function toFilters(value: FilterSheetValue): ReportFilters {
  return Object.fromEntries(
    FILTER_KEYS.flatMap((key) => (value[key]?.length ? [[key, [...(value[key] ?? [])]]] : [])),
  );
}

/** Filter chips on a desktop, a filter sheet behind one button on a phone or tablet (flow 17). */
export function ReportFiltersBar({ choices, value, onChange }: ReportFiltersBarProps) {
  const { t } = useTranslation('report');
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [open, setOpen] = useState(false);
  const count = FILTER_KEYS.reduce((total, key) => total + (value[key]?.length ?? 0), 0);
  const clear =
    count > 0 ? (
      <Button type="button" variant="ghost" size="sm" onClick={() => onChange({})}>
        {t('filters.clear')}
      </Button>
    ) : null;

  if (desktop)
    return (
      <Stack gap={3} aria-label={t('filters.title')} role="group">
        {choices.map(({ key, options }) => (
          <ChipGroup
            key={key}
            label={t(`filters.${key}`)}
            options={options}
            selectionMode="multiple"
            outlined
            size="sm"
            value={[...(value[key] ?? [])]}
            onValueChange={(next) => onChange({ ...value, [key]: next })}
          />
        ))}
        {clear ? (
          <Stack direction="horizontal" gap={2}>
            {clear}
          </Stack>
        ) : null}
      </Stack>
    );

  const filters: FilterSheetFilter[] = choices.map(({ key, options }) => ({
    id: key,
    label: t(`filters.${key}`),
    options,
    selectionMode: 'multiple',
    outlined: true,
  }));
  return (
    <Stack direction="horizontal" gap={2} wrap align="center">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        icon={SlidersHorizontal}
        onClick={() => setOpen(true)}
      >
        {count > 0 ? t('filters.open', { count }) : t('filters.open')}
      </Button>
      {clear}
      <FilterSheet
        key={open ? 'open' : 'closed'}
        open={open}
        title={t('filters.title')}
        description={t('filters.description')}
        filters={filters}
        defaultValue={value}
        applyLabel={t('filters.apply')}
        clearLabel={t('filters.clear')}
        closeLabel={t('filters.close')}
        onApply={(next) => {
          onChange(toFilters(next));
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </Stack>
  );
}
