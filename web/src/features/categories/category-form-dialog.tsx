import { Inline } from '@/shared/ui/atoms/inline';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isApiError } from '@/shared/api/problem';
import { Button } from '@/shared/ui/atoms/button';
import type { CategoryColor } from '@/shared/ui/atoms/category-dot';
import { ColorPicker } from '@/shared/ui/molecules/color-picker';
import { TextField } from '@/shared/ui/molecules/text-field';
import { Dialog } from '@/shared/ui/organisms/dialog';
import {
  useCreateCategory,
  useUpdateCategory,
  type Category,
} from '@/features/categories/use-categories';

interface Props {
  open: boolean;
  category?: Category | null;
  onClose: () => void;
  onSaved?: (category: Category) => void;
  /** Extra action, e.g. delete when editing. */
  extraAction?: React.ReactNode;
}

function CategoryForm({ category, onClose, onSaved, extraAction }: Omit<Props, 'open'>) {
  const { t } = useTranslation(['categories', 'auth']);
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const [name, setName] = useState(category?.name ?? '');
  const [color, setColor] = useState<CategoryColor>(category?.color ?? 'blue');
  const [error, setError] = useState<string | undefined>();

  async function save() {
    if (!name.trim()) {
      setError(t('errors.nameRequired'));
      return;
    }
    try {
      const saved = category
        ? await update.mutateAsync({ id: category.id, body: { name: name.trim(), color } })
        : await create.mutateAsync({ name: name.trim(), color });
      onSaved?.(saved);
      onClose();
    } catch (problem) {
      setError(
        isApiError(problem) && problem.code === 'duplicate_name'
          ? t('errors.nameTaken')
          : t('auth:errors.generic'),
      );
    }
  }

  return (
    <StackedForm
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <TextField
        label={t('name')}
        value={name}
        maxLength={40}
        error={error}
        onChange={(event) => setName(event.target.value)}
      />
      <ColorPicker label={t('color')} value={color} onChange={setColor} />
      <Inline variant="equalMargin">
        {extraAction}
        <Button type="submit" loading={create.isPending || update.isPending}>
          {t('common:actions.save')}
        </Button>
      </Inline>
    </StackedForm>
  );
}

/** Create or edit a category: name and color (artboard 13b), as a sheet. */
export function CategoryFormDialog({ open, category, onClose, onSaved, extraAction }: Props) {
  const { t } = useTranslation('categories');
  return (
    <Dialog open={open} onClose={onClose} title={category ? t('edit') : t('new')}>
      {open ? (
        <CategoryForm
          key={category?.id ?? 'new'}
          category={category}
          onClose={onClose}
          onSaved={onSaved}
          extraAction={extraAction}
        />
      ) : null}
    </Dialog>
  );
}
