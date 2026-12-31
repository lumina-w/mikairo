import { Banner, Dialog, FormField, ImagesField, Stack, toast } from '@mikairo/ui';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { COVER_TITLE_MAX, PHRASE_MAX } from '@/features/vision/objective-draft';
import { useImageDrafts } from '@/features/vision/use-image-picker';
import { useSaveVision, useVision, type Vision } from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/**
 * The form of `/vision/edit?year=` (flow 21, step 2): the image, the title and the description
 * (`phrase`) of a year, all optional. Saving it creates the vision the first time.
 */
export function CoverFormDialog({ params, ...dialog }: FormDialogProps) {
  const me = useMe();
  const online = useOnline();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const year = Number(params.get('year')) || Number(today.slice(0, 4));
  const vision = useVision(year, today, online);
  if (!me.data || vision.data === undefined) return null;
  return <CoverForm {...dialog} year={year} vision={vision.data} online={online} />;
}

function CoverForm({
  year,
  vision,
  online,
  onClose,
  onDirtyChange,
  onSaved,
}: Omit<FormDialogProps, 'id' | 'params'> & {
  year: number;
  vision: Vision | null;
  online: boolean;
}) {
  const { t } = useTranslation('vision');
  const save = useSaveVision();
  const explain = useVisionError();
  const images = useImageDrafts();
  const [saved] = useState(vision);
  const [title, setTitle] = useState(saved?.title ?? '');
  const [phrase, setPhrase] = useState(saved?.phrase ?? '');
  const [removed, setRemoved] = useState(false);
  // The last one chosen takes the place of the others.
  const chosen = images.drafts.at(-1);
  const shown = chosen?.url ?? (removed ? null : (saved?.cover_url ?? null));
  const cover = chosen ? chosen.blob : removed && saved?.cover_url ? null : undefined;
  const dirty =
    title !== (saved?.title ?? '') || phrase !== (saved?.phrase ?? '') || cover !== undefined;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  return (
    <Dialog
      open
      title={saved ? t('cover.edit') : t('empty.create')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('save'),
          ...(save.isPending ? { loadingReason: t('saving') } : {}),
          ...(online ? {} : { disabledReason: t('offlineReason') }),
          onSelect: () =>
            save.mutate(
              { year, title: title.trim() || null, phrase: phrase.trim() || null, cover },
              {
                onSuccess: () => {
                  toast(t('cover.saved'), { tone: 'success' });
                  onSaved();
                },
              },
            ),
        },
      ]}
    >
      <Stack gap={5}>
        {save.error ? (
          <Banner tone="error" title={t('saveFailed')} dismissLabel={t('dismiss')} action={null}>
            {explain(save.error)}
          </Banner>
        ) : null}
        <ImagesField
          layout="single"
          label={t('cover.image')}
          optionalLabel={t('optionalMark')}
          addLabel={t('images.add')}
          changeLabel={t('cover.changeImage')}
          help={t('images.formats')}
          images={shown ? [{ id: shown, src: shown, removeLabel: t('cover.removeImage') }] : []}
          onAdd={images.pick}
          onRemove={() => {
            images.drafts.forEach((draft) => images.remove(draft.url));
            setRemoved(true);
          }}
          {...(images.unreadable ? { error: t('images.unreadable') } : {})}
          {...(images.reading
            ? { loading: true as const, loadingReason: t('images.reading') }
            : { loading: false as const })}
        />
        <FormField
          type="text"
          label={t('cover.name')}
          placeholder={t('cover.namePlaceholder')}
          optionalLabel={t('optionalMark')}
          maxLength={COVER_TITLE_MAX}
          counterLabel={(count, max) => t('counter', { count, max })}
          errorMessages={{}}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <FormField
          type="multiline"
          rows={2}
          label={t('cover.about')}
          placeholder={t('cover.aboutPlaceholder')}
          optionalLabel={t('optionalMark')}
          maxLength={PHRASE_MAX}
          counterLabel={(count, max) => t('counter', { count, max })}
          errorMessages={{}}
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
        />
      </Stack>
    </Dialog>
  );
}
