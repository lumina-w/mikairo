import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Stack } from '@/shared/ui/atoms/stack';
import { Inline } from '@/shared/ui/atoms/inline';
import { IconButton } from '@/shared/ui/atoms/button';
import { CategoryDot, type CategoryColor } from '@/shared/ui/atoms/category-dot';
import { Chip } from '@/shared/ui/atoms/chip';

type FilterKind = 'all' | 'build' | 'quit';
export function DashboardFilters({
  periodTitle,
  rangeLabel,
  canGoNext,
  onPrevious,
  onNext,
  kind,
  onKindChange,
  categories,
  category,
  onCategoryChange,
}: {
  periodTitle: string;
  rangeLabel: string;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  kind: FilterKind;
  onKindChange: (value: FilterKind) => void;
  categories: { id: string; name: string; color: CategoryColor }[];
  category: string | null;
  onCategoryChange: (id: string | null) => void;
}) {
  const { t } = useTranslation('dashboard');
  return (
    <Stack gap="3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Inline variant="compact">
          <IconButton label={t('period.previous')} onClick={onPrevious}>
            <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
          <p className="flex min-w-33 flex-col text-center" aria-live="polite">
            <span className="text-sm font-semibold text-ink">{periodTitle}</span>
            <span className="text-xs font-medium text-ink-2">{rangeLabel}</span>
          </p>
          <IconButton label={t('period.next')} disabled={!canGoNext} onClick={onNext}>
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        </Inline>
        <div role="group" aria-label={t('filters.kindLabel')} className="flex flex-wrap gap-1.5">
          {(['all', 'build', 'quit'] as const).map((value) => (
            <Chip key={value} selected={kind === value} onClick={() => onKindChange(value)}>
              {t(`filters.${value}`)}
            </Chip>
          ))}
        </div>
      </div>
      <div
        role="group"
        aria-label={t('filters.categoryLabel')}
        className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0"
      >
        <Chip outlined selected={!category} onClick={() => onCategoryChange(null)}>
          {t('filters.allCategories')}
        </Chip>
        {categories.map((item) => (
          <Chip
            key={item.id}
            outlined
            selected={category === item.id}
            icon={<CategoryDot color={item.color} />}
            onClick={() => onCategoryChange(item.id)}
          >
            {item.name}
          </Chip>
        ))}
      </div>
    </Stack>
  );
}
