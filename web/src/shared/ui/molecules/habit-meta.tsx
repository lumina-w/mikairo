import { CalendarDays } from 'lucide-react';
import type { CategoryColor } from '@/shared/ui/atoms/category-dot';
import { CategoryTag } from '@/shared/ui/molecules/category-tag';

export function HabitMeta({
  category,
  linkLabel,
}: {
  category?: { name: string; color: CategoryColor } | null;
  linkLabel: string;
}) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {category ? <CategoryTag name={category.name} color={category.color} /> : null}
      <span className="inline-flex items-center gap-1 text-xs text-ink-2">
        <CalendarDays size={13} strokeWidth={1.75} aria-hidden="true" />
        {linkLabel}
      </span>
    </span>
  );
}
