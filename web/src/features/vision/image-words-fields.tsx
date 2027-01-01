import { FormField } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { IMAGE_DESCRIPTION_MAX, IMAGE_TITLE_MAX } from '@/features/vision/objective-draft';

/** What an image of an objective is and why it is there. */
export interface ImageWords {
  title: string;
  description: string;
}

/** The title and the description of an image, both mandatory. */
export function ImageWordsFields({
  words,
  onChange,
  rows,
  checked = false,
}: {
  words: ImageWords;
  onChange: (words: ImageWords) => void;
  rows: number;
  /** Says under each empty field what it lacks, after trying to save. */
  checked?: boolean;
}) {
  const { t } = useTranslation('vision');
  const field = (name: keyof ImageWords) => ({
    label: t(`images.${name}`),
    placeholder: t(`images.${name}Placeholder`),
    required: true,
    counterLabel: (count: number, max: number) => t('counter', { count, max }),
    errorMessages: { valueMissing: t(`images.${name}Missing`) },
    error: checked && !words[name].trim() ? t(`images.${name}Missing`) : undefined,
    value: words[name],
  });
  return (
    <>
      <FormField
        type="text"
        maxLength={IMAGE_TITLE_MAX}
        onChange={(event) => onChange({ ...words, title: event.target.value })}
        {...field('title')}
      />
      <FormField
        type="multiline"
        rows={rows}
        maxLength={IMAGE_DESCRIPTION_MAX}
        onChange={(event) => onChange({ ...words, description: event.target.value })}
        {...field('description')}
      />
    </>
  );
}
