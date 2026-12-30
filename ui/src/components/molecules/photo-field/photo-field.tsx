import { Camera } from 'lucide-react';
import { useId } from 'react';
import { Avatar } from '@/components/atoms/avatar/avatar';
import {
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
} from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { FieldMessage } from '@/components/molecules/field-message/field-message';

/** A photo being read says so on its button. */
export type PhotoFieldBusyProps =
  | { loading?: false; loadingReason?: never }
  | {
      /** Shows a spinner on the button that chooses a photo and disables the one that removes it. */
      loading: true;
      /** What is running, such as "Preparing your photo". */
      loadingReason: string;
    };

export type PhotoFieldProps = PhotoFieldBusyProps & {
  /** The words of the button that opens the picker, such as "Add photo" or "Change photo". */
  chooseLabel: string;
  /** What is wrong with the chosen file, such as "We could not read this image". */
  error?: string;
  /** What the photo can be and who sees it, under the buttons. */
  help?: string;
  /** What the field is, such as "Photo"; it names the group. */
  label: string;
  /** The person's name; its initials show without a photo. */
  name: string;
  /** Runs when the person asks for a photo; the product opens the picker of the device. */
  onChoose: () => void;
  /** Runs when the person takes the photo out; left out, there is nothing to remove. */
  onRemove?: () => void;
  /** The address of the photo as the form holds it, saved or just chosen. */
  photo?: string;
  /** The words of the button that takes the photo out, such as "Remove photo". */
  removeLabel: string;
};

/**
 * The photo of a person inside a form: what it looks like now, with the ways to choose another and
 * to remove it. Like any field it only changes the form; the photo is saved with the rest.
 */
export function PhotoField({
  chooseLabel,
  error,
  help,
  label,
  loading = false,
  loadingReason = '',
  name,
  onChoose,
  onRemove,
  photo,
  removeLabel,
}: PhotoFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const message = error ?? help;
  const choosing: ButtonLoadingProps = loading ? { loading: true, loadingReason } : {};
  const waiting: ButtonDisabledProps = loading
    ? { disabled: true, disabledReason: loadingReason }
    : {};
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={message ? messageId : undefined}
      className="flex flex-col gap-2"
    >
      <Text as="span" id={labelId} variant="label">
        {label}
      </Text>
      <div className="flex items-center gap-4">
        <Avatar name={name} src={photo} size="lg" />
        <div className="flex min-w-0 flex-1 flex-wrap justify-end gap-2">
          {onRemove && (
            <Button variant="ghost" size="sm" onClick={onRemove} {...waiting}>
              {removeLabel}
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={Camera} onClick={onChoose} {...choosing}>
            {chooseLabel}
          </Button>
        </div>
      </div>
      {message && (
        <FieldMessage id={messageId} tone={error ? 'error' : 'helper'}>
          {message}
        </FieldMessage>
      )}
    </div>
  );
}
