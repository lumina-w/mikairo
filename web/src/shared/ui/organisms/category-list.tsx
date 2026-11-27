import type { CategoryColor } from '@/shared/ui/atoms/category-dot';
import { ListItem } from '@/shared/ui/atoms/list-item';
import { CategoryRow } from '@/shared/ui/molecules/category-row';

export function CategoryList({
  categories,
  disabled,
  onSelect,
}: {
  categories: { id: string; color: CategoryColor; name: string; value: string }[];
  disabled?: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
      {categories.map((category) => (
        <ListItem key={category.id}>
          <CategoryRow
            color={category.color}
            name={category.name}
            value={category.value}
            disabled={disabled}
            onClick={() => onSelect(category.id)}
          />
        </ListItem>
      ))}
    </ul>
  );
}
