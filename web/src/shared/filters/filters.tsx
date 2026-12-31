import {
  Button,
  Chip,
  FilterSheet,
  type FilterSheetChoice,
  type FilterSheetFilter,
  type FilterSheetValue,
  IconButton,
  Stack,
} from '@mikairo/ui';
import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActiveFilter } from '@/shared/filters/active-filters';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';

/**
 * The only button that opens filters, the same on every page: "Filter", or "Filter and organize"
 * where the window also groups and sorts. On a phone it is its icon and how many are on.
 */
export function FilterButton({
  count,
  organize = false,
  section,
  onClick,
}: {
  /** How many values are on, as many as the chips. */
  count: number;
  organize?: boolean;
  /** What it filters, where a page has more than one. */
  section?: string;
  onClick: () => void;
}) {
  const { t } = useTranslation('common');
  const phone = useMediaQuery(PHONE_QUERY);
  const action = organize ? 'organize' : 'filter';
  const label = count > 0 ? t(`filters.${action}Count`, { count }) : t(`filters.${action}`);
  const name = section ? t('filters.of', { label, section }) : label;
  const shared = {
    type: 'button',
    variant: 'secondary',
    icon: SlidersHorizontal,
    'aria-label': name,
    onClick,
  } as const;
  if (phone && count === 0) return <IconButton {...shared} />;
  return (
    <Button {...shared} size="sm">
      {phone ? String(count) : label}
    </Button>
  );
}

/** The only window of filters: a dropdown each and, when it organizes, group by and sort by. */
export function FilterWindow({
  open,
  title,
  description,
  filters,
  organize,
  value,
  adjust = (next) => next,
  onApply,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  /** The filters, or how to build them from the draft when one depends on another. */
  filters: readonly FilterSheetFilter[] | ((draft: FilterSheetValue) => FilterSheetFilter[]);
  organize?: readonly FilterSheetChoice[];
  /** What is on now, the choices of `organize` included. */
  value: FilterSheetValue;
  /** Corrects a change of the draft, such as dropping the category of another area. */
  adjust?: (next: FilterSheetValue, previous: FilterSheetValue) => FilterSheetValue;
  onApply: (value: FilterSheetValue) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation('common');
  const [draft, setDraft] = useState(value);
  const [wasOpen, setWasOpen] = useState(open);
  // Each opening starts from what is on, so a draft closed without applying is dropped.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(value);
  }
  return (
    <FilterSheet
      open={open}
      layout="dropdowns"
      title={title}
      {...(description ? { description } : {})}
      applyLabel={t('filters.apply')}
      clearLabel={t('filters.clear')}
      closeLabel={t('filters.close')}
      filters={typeof filters === 'function' ? filters(draft) : filters}
      {...(organize ? { organize } : {})}
      value={draft}
      onValueChange={(next) => setDraft(adjust(next, draft))}
      onApply={onApply}
      onClose={onClose}
    />
  );
}

/** A chip for each value that is on, which takes it off; nothing without filters. */
export function FilterChips({
  active,
  value,
  onChange,
}: {
  active: readonly ActiveFilter[];
  value: FilterSheetValue;
  onChange: (value: FilterSheetValue) => void;
}) {
  const { t } = useTranslation('common');
  if (active.length === 0) return null;
  return (
    <Stack direction="horizontal" gap={2} wrap align="center">
      {active.map((item) => (
        <Chip
          key={`${item.id}-${item.value}`}
          size="sm"
          selected
          onSelectedChange={() =>
            onChange({
              ...value,
              [item.id]: (value[item.id] ?? []).filter((other) => other !== item.value),
            })
          }
        >
          {t('filters.chip', { filter: item.filter, value: item.label })}
        </Chip>
      ))}
    </Stack>
  );
}
