import { cn } from '@/shared/lib/cn';
import { CategoryDot, type CategoryColor } from '@/shared/ui/atoms/category-dot';

/** Category dot plus name: the color never stands alone. */
export function CategoryTag({
  name,
  color,
  className,
}: {
  name: string;
  color: CategoryColor;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-ink-2',
        className,
      )}
    >
      <CategoryDot color={color} />
      <span className="truncate">{name}</span>
    </span>
  );
}
