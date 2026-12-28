import { Banner, Dialog, FormField, ImagesField, Stack, toast } from '@mikairo/ui';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { PHRASE_MAX } from '@/features/vision/objective-draft';
import { useImageDrafts } from '@/features/vision/use-image-picker';
import { useSaveVision, useVision, type Vision } from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/**
 * The form of `/goals/vision/edit?year=` (flow 21, step 2): the phrase and the cover of a year, both
 * optional. Saving it creates the vision the first time.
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
  const [phrase, setPhrase] = useState(saved?.phrase ?? '');
  const [removed, setRemoved] = useState(false);
  const chosen = images.drafts[0];
  const shown = chosen?.url ?? (removed ? null : (saved?.cover_url ?? null));
  const cover = chosen ? chosen.blob : removed && saved?.cover_url ? null : undefined;
  const dirty = phrase !== (saved?.phrase ?? '') || cover !== undefined;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  return (
    <Dialog
      open
      title={saved ? t('cover.edit') : t('empty.create')}
      description={t('cover.description', { year })}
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
              { year, phrase: phrase.trim() || null, cover },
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
        <FormField
          type="multiline"
          rows={2}
          label={t('cover.phrase')}
          placeholder={t('cover.phrasePlaceholder')}
          helper={t('optional')}
          maxLength={PHRASE_MAX}
          counterLabel={(count, max) => t('counter', { count, max })}
          errorMessages={{}}
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
        />
        <ImagesField
          label={t('cover.image')}
          addLabel={t('images.add')}
          help={t('images.formats')}
          max={1}
          maxReason={t('cover.imageMax')}
          images={
            shown ? [{ id: shown, src: shown, removeLabel: t('images.remove', { number: 1 }) }] : []
          }
          onAdd={images.pick}
          onRemove={(url) => {
            if (chosen) images.remove(url);
            else setRemoved(true);
          }}
          {...(images.unreadable ? { error: t('images.unreadable') } : {})}
          {...(images.reading
            ? { loading: true as const, loadingReason: t('images.reading') }
            : { loading: false as const })}
        />
      </Stack>
    </Dialog>
  );
}
