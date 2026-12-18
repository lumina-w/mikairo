import { CategoryDot, type CategoryColor } from '@/shared/ui/atoms/category-dot';

export function CategoryRow({
  color,
  name,
  value,
  disabled,
  onClick,
}: {
  color: CategoryColor;
  name: string;
  value: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
    >
      <CategoryDot color={color} size={10} />
      <span className="min-w-0 flex-1 truncate text-md font-medium text-ink">{name}</span>
      <span className="flex-none text-sm text-ink-2">{value}</span>
    </button>
  );
}
