import { ListRow, ListSection } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { type Branch, nameIn } from '@/features/habits/habit-list/habit-groups';
import { NameActions } from '@/features/habits/habit-list/name-actions';
import {
  useDeleteSubcategory,
  useRenameSubcategory,
} from '@/features/habits/habit-form/use-habit-form-data';

/** The "Otro" subcategories of the person (R22), each with Rename and Delete. */
export function OwnSubcategories({ own }: { own: readonly Branch[] }) {
  const { t, i18n } = useTranslation('categories');
  const locale = i18n.language;
  const rename = useRenameSubcategory();
  const remove = useDeleteSubcategory();
  return (
    <ListSection headingLevel="h3" title={t('own.title')} footer={t('own.footer')}>
      {own.map(({ area, category, subcategory: item }, index) => {
        const name = nameIn(item, locale);
        return (
          <ListRow
            key={item.id}
            as="li"
            divider={index > 0}
            title={name}
            description={`${nameIn(area, locale)} · ${nameIn(category, locale)}`}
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
