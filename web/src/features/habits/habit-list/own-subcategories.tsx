import { ListRow, ListSection } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import { NameActions } from '@/features/habits/habit-list/name-actions';
import {
  useDeleteSubcategory,
  useRenameSubcategory,
} from '@/features/habits/habit-form/use-habit-form-data';
import type { LifeAreaTree } from '@/features/categories/use-life-tree';

/** The "Otro" subcategories of the person (R22), each with Rename and Delete. */
export function OwnSubcategories({ tree }: { tree: readonly LifeAreaTree[] }) {
  const { t, i18n } = useTranslation('categories');
  const locale = i18n.language;
  const rename = useRenameSubcategory();
  const remove = useDeleteSubcategory();
  const own = tree.flatMap((area) =>
    area.categories.flatMap((category) =>
      category.subcategories
        .filter((item) => item.is_custom)
        .map((item) => ({ item, where: `${nameIn(area, locale)} · ${nameIn(category, locale)}` })),
    ),
  );
  if (own.length === 0) return null;
  return (
    <ListSection title={t('own.title')} footer={t('own.footer')}>
      {own.map(({ item, where }, index) => {
        const name = nameIn(item, locale);
        return (
          <ListRow
            key={item.id}
            as="li"
            divider={index > 0}
            title={name}
            description={where}
            control="button"
            action={
              <NameActions
                name={name}
                maxLength={40}
                copy="own"
                onRename={(value) => rename.mutateAsync({ id: item.id, name: value })}
                onDelete={() => remove.mutateAsync(item.id)}
              />
            }
          />
        );
      })}
    </ListSection>
  );
}
