import { categoryTone, type CategoryColor } from '@/shared/ui/atoms/category-colors';

export type { CategoryColor };

import { cn } from '@/shared/lib/cn';

/** 8 px category dot; always shown next to the category name (color is never the only signal). */
export function CategoryDot({
  color,
  size = 8,
  className,
}: {
  color: CategoryColor;
  size?: 8 | 10;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block flex-none rounded-full',
        size === 10 ? 'size-2.5' : 'size-2',
        categoryTone(color).bg,
        className,
      )}
    />
  );
}
