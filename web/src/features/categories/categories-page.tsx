import { FieldGroup } from '@/shared/ui/molecules/field-group';
import { Plus } from 'lucide-react';
import { CategoryEmptyArt } from '@/shared/ui/molecules/app-illustrations';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useOnline } from '@/shared/hooks/use-online';
import { Button } from '@/shared/ui/atoms/button';
import { CategoryDot } from '@/shared/ui/atoms/category-dot';
import { CategoryList } from '@/shared/ui/organisms/category-list';
import { RadioListRow } from '@/shared/ui/molecules/radio-list-row';
import { Banner } from '@/shared/ui/molecules/banner';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { toast } from '@/shared/ui/organisms/toast-store';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { CategoryFormDialog } from '@/features/categories/category-form-dialog';
import {
  useCategories,
  useDeleteCategory,
  type Category,
} from '@/features/categories/use-categories';

/** Categories (13a), edit sheet (13b) and delete with reassignment (13c). Edited online. */
export function CategoriesPage() {
  const { t } = useTranslation(['categories', 'common']);
  const { id } = useParams();
  const navigate = useNavigate();
  const online = useOnline();
  const categories = useCategories();
  const remove = useDeleteCategory();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [reassignTo, setReassignTo] = useState('');
  const editing = categories.data?.find((c) => c.id === id) ?? null;

  if (categories.isPending) return <PageSkeleton />;
  if (categories.isError) throw categories.error;

  return (
    <Page
      title={t('title')}
      actions={
        <Button
          icon={<Plus size={18} strokeWidth={1.75} aria-hidden="true" />}
          disabled={!online}
          onClick={() => setCreating(true)}
        >
          {t('new')}
        </Button>
      }
    >
      {!online ? <Banner variant="offline">{t('common:onlineOnly')}</Banner> : null}
      {categories.data.length === 0 ? (
        <EmptyState
          illustration={<CategoryEmptyArt />}
          title={t('new')}
          action={
            <Button disabled={!online} onClick={() => setCreating(true)}>
              {t('new')}
            </Button>
          }
        />
      ) : (
        <CategoryList
          categories={categories.data.map((category) => ({
            id: category.id,
            color: category.color,
            name: category.name,
            value: t('habitCount', { count: category.habits_count }),
          }))}
          disabled={!online}
          onSelect={(id) => void navigate(`/categories/${id}`)}
        />
      )}
      <CategoryFormDialog open={creating} onClose={() => setCreating(false)} />
      <CategoryFormDialog
        open={Boolean(editing) && !deleting}
        category={editing}
        onClose={() => void navigate('/categories')}
        extraAction={
          editing ? (
            <Button variant="dangerGhost" onClick={() => setDeleting(editing)}>
              {t('delete')}
            </Button>
          ) : null
        }
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        destructive
        title={t('deleteDialog.title', { category: deleting?.name ?? '' })}
        body={t('deleteDialog.body', { count: deleting?.habits_count ?? 0 })}
        confirmLabel={t('deleteDialog.confirm', { count: deleting?.habits_count ?? 0 })}
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void remove
            .mutateAsync({ id: deleting.id, reassignTo: reassignTo || undefined })
            .then(() => {
              toast.success(t('common:actions.delete'));
              setDeleting(null);
              void navigate('/categories');
            });
        }}
      >
        {deleting && deleting.habits_count > 0 ? (
          <FieldGroup
            variant="hidden"
            legend={t('deleteDialog.body', { count: deleting.habits_count })}
          >
            {[...categories.data.filter((c) => c.id !== deleting.id), null].map((target) => (
              <RadioListRow
                key={target?.id ?? 'none'}
                name="reassign"
                checked={reassignTo === (target?.id ?? '')}
                onChange={() => setReassignTo(target?.id ?? '')}
                icon={target ? <CategoryDot color={target.color} /> : undefined}
              >
                {target?.name ?? t('deleteDialog.none')}
              </RadioListRow>
            ))}
          </FieldGroup>
        ) : null}
      </ConfirmDialog>
    </Page>
  );
}
