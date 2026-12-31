import { Dialog, FormField, ImagesField, Stack, Text, toast } from '@mikairo/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_IMAGES } from '@/features/vision/objective-draft';
import { useImagePicker } from '@/features/vision/use-image-picker';
import {
  type Objective,
  useAddObjectiveImage,
  useDeleteVisionImage,
  useDescribeVisionImage,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';

type ObjectiveImage = Objective['images'][number];

const TITLE_MAX = 80;
const DESCRIPTION_MAX = 280;

/** What an image is and why it is there, both optional. */
function DescribeDialog({
  image,
  number,
  onClose,
}: {
  image: ObjectiveImage;
  number: number;
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  const describe = useDescribeVisionImage();
  const [title, setTitle] = useState(image.title ?? '');
  const [description, setDescription] = useState(image.description ?? '');
  const shared = {
    helper: t('optional'),
    counterLabel: (count: number, max: number) => t('counter', { count, max }),
    errorMessages: {},
  };
  return (
    <Dialog
      open
      title={t('images.describe', { number })}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('save'),
          ...(describe.isPending ? { loadingReason: t('saving') } : {}),
          onSelect: () =>
            describe.mutate(
              { id: image.id, title: title.trim(), description: description.trim() },
              { onSuccess: onClose, onError: (error) => toast(explain(error)) },
            ),
        },
      ]}
    >
      <Stack gap={4}>
        <FormField
          type="text"
          label={t('images.title')}
          placeholder={t('images.titlePlaceholder')}
          maxLength={TITLE_MAX}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          {...shared}
        />
        <FormField
          type="multiline"
          rows={3}
          label={t('images.description')}
          placeholder={t('images.descriptionPlaceholder')}
          maxLength={DESCRIPTION_MAX}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          {...shared}
        />
      </Stack>
    </Dialog>
  );
}

/**
 * The reference images of an objective, each with its optional title and description. The first is
 * its cover. Each one is saved as soon as it is added, described or taken out.
 */
export function ObjectiveImages({
  objective,
  readOnly,
}: {
  objective: Objective;
  readOnly: boolean;
}) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  const add = useAddObjectiveImage();
  const remove = useDeleteVisionImage();
  const picker = useImagePicker((image) => add.mutate({ id: objective.id, image }));
  const [describing, setDescribing] = useState<string>();
  const index = objective.images.findIndex(({ id }) => id === describing);
  const described = objective.images[index];
  const error = picker.unreadable
    ? t('images.unreadable')
    : (add.error ?? remove.error)
      ? explain(add.error ?? remove.error)
      : undefined;
  return (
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
        images={objective.images.map(({ id, url, title, description }, place) => ({
          id,
          src: url,
          removeLabel: t('images.remove', { number: place + 1 }),
          editLabel: t('images.describe', { number: place + 1 }),
          ...(title ? { title } : {}),
          ...(description ? { description } : {}),
        }))}
        onAdd={() => {
          add.reset();
          remove.reset();
          picker.pick();
        }}
        onEdit={setDescribing}
        onRemove={(id) => remove.mutate(id)}
        {...(readOnly ? {} : { help: t('images.referenceHelp') })}
        {...(error ? { error } : {})}
        {...(picker.reading || add.isPending || remove.isPending
          ? { loading: true as const, loadingReason: t('images.reading') }
          : { loading: false as const })}
      />
      {described ? (
        <DescribeDialog
          key={described.id}
          image={described}
          number={index + 1}
          onClose={() => setDescribing(undefined)}
        />
      ) : null}
    </Stack>
  );
}
