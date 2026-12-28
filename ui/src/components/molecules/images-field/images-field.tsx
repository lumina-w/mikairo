import { ImagePlus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import {
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
} from '@/components/atoms/button/button';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { FieldMessage } from '@/components/molecules/field-message/field-message';

/** One image the form holds, saved or just chosen. */
export interface ImagesFieldImage {
  /** Identifies the image for `onRemove`. */
  id: string;
  /** Names the button that takes the image out, such as "Remove image 1". */
  removeLabel: string;
  /** The address of the image. */
  src: string;
}

/** An image being read says so on the button that adds. */
export type ImagesFieldBusyProps =
  | { loading?: false; loadingReason?: never }
  | {
      /** Shows a spinner on the button that adds an image. */
      loading: true;
      /** What is running, such as "Preparing your image". */
      loadingReason: string;
    };

export type ImagesFieldProps = ImagesFieldBusyProps & {
  /** The words of the button that opens the picker, such as "Add image". */
  addLabel: string;
  /** What is wrong with the chosen file, such as "We could not read this image". */
  error?: string;
  /** What the images can be and which one shows first, under the field. */
  help?: string;
  /** The images the form holds, in order. */
  images: readonly ImagesFieldImage[];
  /** What the field is, such as "Images"; it names the group. */
  label: string;
  /** The most images it takes. */
  max: number;
  /** Why no more can be added once `max` is reached, such as "Up to three images". */
  maxReason: string;
  /** Runs when the person asks for an image; the product opens the picker of the device. */
  onAdd: () => void;
  /** Runs when the person takes an image out. */
  onRemove: (id: string) => void;
};

/**
 * The images of something inside a form, such as an objective: what they look like now, with the
 * ways to add another and to take one out. The product opens the picker and shrinks the file.
 */
export function ImagesField({
  addLabel,
  error,
  help,
  images,
  label,
  loading = false,
  loadingReason = '',
  max,
  maxReason,
  onAdd,
  onRemove,
}: ImagesFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const message = error ?? help;
  const adding: ButtonLoadingProps | ButtonDisabledProps = loading
    ? { loading: true, loadingReason }
    : images.length >= max
      ? { disabled: true, disabledReason: maxReason }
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
      {images.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {images.map((image) => (
            <li
              key={image.id}
              className="flex flex-col overflow-hidden rounded-control border border-border bg-surface-sunken"
            >
              <img src={image.src} alt="" className="aspect-square w-full object-cover" />
              <span className="flex justify-center">
                <IconButton
                  type="button"
                  variant="ghost"
                  icon={Trash2}
                  aria-label={image.removeLabel}
                  onClick={() => onRemove(image.id)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={ImagePlus}
          onClick={onAdd}
          {...adding}
        >
          {addLabel}
        </Button>
      </div>
      {message && (
        <FieldMessage id={messageId} tone={error ? 'error' : 'helper'}>
          {message}
        </FieldMessage>
      )}
    </div>
  );
}
