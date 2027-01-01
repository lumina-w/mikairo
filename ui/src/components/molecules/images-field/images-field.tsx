import { ImagePlus, ImageUp, Pencil, Trash2, TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import {
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
} from '@/components/atoms/button/button';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { FieldMark } from '@/lib/field-mark';
import { FieldMessage } from '@/components/molecules/field-message/field-message';

/** One image the form holds, saved or just chosen. */
export interface ImagesFieldImage {
  /** What the image shows, in the words of the person, under its title. */
  description?: string;
  /** Names the button that edits its title and description, such as "Describe image 1". */
  editLabel?: string;
  /** Identifies the image for `onRemove`. */
  id: string;
  /**
   * What the image still lacks, such as "Title and description missing", in a warning pill under the
   * words it has; short, since a pill keeps one line.
   */
  missing?: string;
  /** Names the button that takes the image out, such as "Remove image 1"; its words in `single`. */
  removeLabel: string;
  /** The address of the image. */
  src: string;
  /** The title the person gave it, under the image. */
  title?: string;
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

/** Several small images in a grid, or one that fills the width of the field. */
export type ImagesFieldLayoutProps =
  | {
      changeLabel?: never;
      /** `grid` for several images, by default; `single` for one large image, such as a cover. */
      layout?: 'grid';
      /** The most images it takes; required in `grid`. */
      max: number;
      /** Why no more can be added once `max` is reached, such as "Up to three images". */
      maxReason: string;
    }
  | {
      /**
       * The words of the button that replaces the image of `single`, such as "Change image"; it runs
       * `onAdd`, and the image chosen takes the place of the one shown.
       */
      changeLabel: string;
      layout: 'single';
      max?: never;
      maxReason?: never;
    };

export type ImagesFieldProps = ImagesFieldBusyProps &
  ImagesFieldLayoutProps & {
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
    /** Runs when the person asks for an image; the product opens the picker of the device. */
    onAdd: () => void;
    /** Runs when the person edits the words of an image that has an `editLabel`. */
    onEdit?: (id: string) => void;
    /**
     * The word that marks an optional field, such as "(optional)", in the product's language: muted
     * after the label and read with it.
     */
    optionalLabel?: string;
    /** Runs when the person takes an image out. */
    onRemove: (id: string) => void;
    /** Only shows the images and their words, without a button. */
    readOnly?: boolean;
  };

/**
 * The images of something inside a form, such as an objective: what they look like now, with the
 * ways to add another and to take one out. The product opens the picker and shrinks the file.
 */
export function ImagesField({
  addLabel,
  changeLabel,
  error,
  help,
  images,
  label,
  layout = 'grid',
  loading = false,
  loadingReason = '',
  max,
  maxReason,
  onAdd,
  onEdit,
  onRemove,
  optionalLabel,
  readOnly = false,
}: ImagesFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const message = error ?? help;
  const adding: ButtonLoadingProps | ButtonDisabledProps = loading
    ? { loading: true, loadingReason }
    : max !== undefined && images.length >= max
      ? { disabled: true, disabledReason: maxReason ?? '' }
      : {};
  // With words under them the images need more width than three to a row on a phone or a tablet.
  const described =
    onEdit !== undefined ||
    images.some((image) => image.title ?? image.description ?? image.missing);
  const waiting: ButtonDisabledProps = loading
    ? { disabled: true, disabledReason: loadingReason }
    : {};
  const single = layout === 'single';
  const [only] = images;
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={message ? messageId : undefined}
      className="flex flex-col gap-2"
    >
      <Text as="span" id={labelId} variant="label" className="inline-flex items-baseline gap-1">
        {label}
        <FieldMark optionalLabel={optionalLabel} />
      </Text>
      {single && (
        <div
          data-part="frame"
          className="flex aspect-video max-h-[22dvh] w-full items-center justify-center overflow-hidden rounded-control border border-border bg-surface-sunken"
        >
          {only ? (
            <img src={only.src} alt="" className="size-full object-cover" />
          ) : (
            !readOnly && (
              <Button variant="secondary" size="sm" icon={ImagePlus} onClick={onAdd} {...adding}>
                {addLabel}
              </Button>
            )
          )}
        </div>
      )}
      {single && only && !readOnly && (
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="dangerGhost" size="sm" onClick={() => onRemove(only.id)} {...waiting}>
            {only.removeLabel}
          </Button>
          <Button variant="secondary" size="sm" icon={ImageUp} onClick={onAdd} {...adding}>
            {changeLabel}
          </Button>
        </div>
      )}
      {!single && images.length > 0 && (
        <div className="@container">
          <ul
            className={cn(
              'm-0 grid list-none gap-2 p-0',
              described ? 'grid-cols-1 @regular:grid-cols-2 @tablet:grid-cols-3' : 'grid-cols-3',
            )}
          >
            {images.map((image) => (
              <li
                key={image.id}
                className="flex flex-col overflow-hidden rounded-control border border-border bg-surface-sunken"
              >
                <img src={image.src} alt="" className="aspect-video w-full object-cover" />
                {(image.title ?? image.description ?? image.missing) && (
                  <span className="flex min-w-0 flex-col gap-0.5 p-3">
                    {image.title && (
                      <Text as="span" variant="label" className="break-words">
                        {image.title}
                      </Text>
                    )}
                    {image.description && (
                      <Text as="span" variant="bodySm" className="break-words">
                        {image.description}
                      </Text>
                    )}
                    {image.missing && (
                      <span className="flex">
                        <StatusPill icon={TriangleAlert} tone="warning">
                          {image.missing}
                        </StatusPill>
                      </span>
                    )}
                  </span>
                )}
                {!readOnly && (
                  <span
                    className={cn('flex', described ? 'mt-auto justify-end' : 'justify-center')}
                  >
                    {onEdit && image.editLabel && (
                      <IconButton
                        type="button"
                        variant="ghost"
                        icon={Pencil}
                        aria-label={image.editLabel}
                        onClick={() => onEdit(image.id)}
                      />
                    )}
                    <IconButton
                      type="button"
                      variant="ghost"
                      icon={Trash2}
                      aria-label={image.removeLabel}
                      onClick={() => onRemove(image.id)}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!single && !readOnly && (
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
      )}
      {message && (
        <FieldMessage id={messageId} tone={error ? 'error' : 'helper'}>
          {message}
        </FieldMessage>
      )}
    </div>
  );
}
