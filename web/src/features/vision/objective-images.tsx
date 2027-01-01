import { Banner, Dialog, ImagesField, Stack, Text } from '@mikairo/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ImageWords, ImageWordsFields } from '@/features/vision/image-words-fields';
import { MAX_IMAGES } from '@/features/vision/objective-draft';
import { useImageDrafts } from '@/features/vision/use-image-picker';
import {
  type Objective,
  useAddObjectiveImage,
  useDeleteVisionImage,
  useDescribeVisionImage,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';

/** An image with its title and description. It is saved with both, or not at all. */
function ImageDialog({
  heading,
  saveLabel,
  src,
  initial,
  online,
  pending,
  failure,
  onSave,
  onClose,
}: {
  heading: string;
  saveLabel: string;
  src: string;
  initial: ImageWords;
  online: boolean;
  pending: boolean;
  /** Why the last try was not saved. */
  failure: string | undefined;
  onSave: (words: ImageWords) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const [words, setWords] = useState(initial);
  const [checked, setChecked] = useState(false);
  const save = () => {
    const title = words.title.trim();
    const description = words.description.trim();
    setChecked(true);
    if (title && description) onSave({ title, description });
  };
  return (
    <Dialog
      open
      title={heading}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: saveLabel,
          ...(pending ? { loadingReason: t('saving') } : {}),
          ...(online ? {} : { disabledReason: t('offlineReason') }),
          onSelect: save,
        },
      ]}
    >
      <Stack gap={4}>
        {failure ? (
          <Banner tone="error" title={t('saveFailed')} dismissLabel={t('dismiss')} action={null}>
            {failure}
          </Banner>
        ) : null}
        <ImagesField
          layout="single"
          readOnly
          label={t('images.preview')}
          addLabel={t('images.add')}
          changeLabel={t('cover.changeImage')}
          images={[{ id: src, src, removeLabel: t('cover.removeImage') }]}
          onAdd={() => undefined}
          onRemove={() => undefined}
        />
        <ImageWordsFields words={words} onChange={setWords} rows={3} checked={checked} />
      </Stack>
    </Dialog>
  );
}

/**
 * The reference images of an objective, each with its title and description. The first is its cover.
 * One is added or changed in its dialog, and taken out at once. Without a connection only an open
 * dialog stays, with what was written in it.
 */
export function ObjectiveImages({
  objective,
  readOnly,
  online,
}: {
  objective: Objective;
  readOnly: boolean;
  online: boolean;
}) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  const add = useAddObjectiveImage();
  const describe = useDescribeVisionImage();
  const remove = useDeleteVisionImage();
  const picker = useImageDrafts();
  const [describing, setDescribing] = useState<string>();
  const chosen = picker.drafts.at(-1);
  const index = objective.images.findIndex(({ id }) => id === describing);
  const described = objective.images[index];
  const error = picker.unreadable
    ? t('images.unreadable')
    : remove.error
      ? explain(remove.error)
      : undefined;
  const missing = ({ title, description }: Objective['images'][number]) =>
    title && description
      ? undefined
      : t(`images.lacks.${title ? 'description' : description ? 'title' : 'both'}`);
  const closeDescribed = () => {
    setDescribing(undefined);
    describe.reset();
  };
  return (
    <>
      {online && (!readOnly || objective.images.length > 0) ? (
        <Stack as="section" gap={3} aria-labelledby="objective-images">
          <Text as="h2" id="objective-images" variant="heading3">
            {t('images.reference')}
          </Text>
          <ImagesField
            label={t('images.label')}
            addLabel={t('images.add')}
            max={MAX_IMAGES}
            maxReason={t('images.max')}
            readOnly={readOnly}
            images={objective.images.map((image, place) => {
              const lacks = readOnly ? undefined : missing(image);
              return {
                id: image.id,
                src: image.url,
                removeLabel: t('images.remove', { number: place + 1 }),
                editLabel: t('images.describe', { number: place + 1 }),
                ...(image.title ? { title: image.title } : {}),
                ...(image.description ? { description: image.description } : {}),
                ...(lacks ? { missing: lacks } : {}),
              };
            })}
            onAdd={() => {
              remove.reset();
              picker.pick();
            }}
            onEdit={setDescribing}
            onRemove={(id) => remove.mutate(id)}
            {...(readOnly ? {} : { help: t('images.referenceHelp') })}
            {...(error ? { error } : {})}
            {...(picker.reading || remove.isPending
              ? { loading: true as const, loadingReason: t('images.reading') }
              : { loading: false as const })}
          />
        </Stack>
      ) : null}
      {chosen ? (
        <ImageDialog
          key={chosen.url}
          heading={t('images.add')}
          saveLabel={t('images.confirm')}
          src={chosen.url}
          initial={{ title: '', description: '' }}
          online={online}
          pending={add.isPending}
          failure={add.error ? explain(add.error) : undefined}
          onSave={(words) =>
            add.mutate(
              { id: objective.id, image: { blob: chosen.blob, ...words } },
              { onSuccess: () => picker.remove(chosen.url) },
            )
          }
          onClose={() => {
            picker.remove(chosen.url);
            add.reset();
          }}
        />
      ) : null}
      {described ? (
        <ImageDialog
          key={described.id}
          heading={t('images.describe', { number: index + 1 })}
          saveLabel={t('save')}
          src={described.url}
          initial={{ title: described.title ?? '', description: described.description ?? '' }}
          online={online}
          pending={describe.isPending}
          failure={describe.error ? explain(describe.error) : undefined}
          onSave={(words) =>
            describe.mutate({ id: described.id, ...words }, { onSuccess: closeDescribed })
          }
          onClose={closeDescribed}
        />
      ) : null}
    </>
  );
}
