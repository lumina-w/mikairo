import * as RadioGroup from '@radix-ui/react-radio-group';
import type { LucideIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Card } from '@/components/atoms/card/card';
import { Icon } from '@/components/atoms/icon/icon';
import { Label } from '@/components/atoms/label/label';
import { Radio, type RadioDisabledProps } from '@/components/atoms/radio/radio';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';
import { FieldMark } from '@/lib/field-mark';

export type RadioCardGroupColumns = 1 | 2 | 3;
export type RadioCardGroupSize = 'md' | 'sm';

/** One answer: a card with its radio, its title and an optional description and icon. */
export type RadioCardOption = RadioDisabledProps & {
  /** A line under the title that describes the radio, in the product's language. */
  description?: string;
  /** A Lucide icon before the title, drawn by Icon at `md`; decorative. */
  icon?: LucideIcon;
  /** The title of the card, which names its radio, in the product's language. */
  label: string;
  /** The value the group reports, unique within the group. */
  value: string;
};

/** A disabled group keeps every radio focusable and says why in each radio's tooltip. */
export type RadioCardGroupDisabledProps =
  | {
      /** Disables every card; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the group is disabled, shown in the tooltip of every radio. */
      disabledReason?: never;
    }
  | {
      /** Disables every card; it then needs `disabledReason`. */
      disabled: true;
      /** Why the group is disabled, shown in the tooltip of every radio. */
      disabledReason: string;
    };

export type RadioCardGroupProps = RadioCardGroupDisabledProps & {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** `2` or `3` lays the cards in columns once the group is 480 px wide; one column below it. */
  columns?: RadioCardGroupColumns;
  /** The value chosen at first when the group owns its state. */
  defaultValue?: string;
  /** The error under the cards, which marks the group and its radios invalid and is announced. */
  error?: string;
  /** A hint under the cards, read with the group. */
  hint?: string;
  /** The question the cards answer, which names the group. */
  legend: string;
  /** Hides the legend from the screen and keeps it for assistive technology, for a step whose heading already asks the question. */
  legendHidden?: boolean;
  /** The name the chosen value is sent under when the group is inside a form. */
  name?: string;
  /** Called with the value of the card the person chooses. */
  onValueChange?: (value: string) => void;
  /**
   * The word that marks an optional field, such as "(optional)", in the product's language: muted
   * after the legend and read with it. Left out of a `required` field.
   */
  optionalLabel?: string;
  /** The answers, in the order they show. */
  options: readonly RadioCardOption[];
  /** Marks the group required (an asterisk after the legend and `aria-required`); the product sets `error` when it is left empty. */
  required?: boolean;
  /** `md` for a step with a few answers, with the `title` text style; `sm` for a denser list, with the `label` style and 12 px padding. */
  size?: RadioCardGroupSize;
  /** The chosen value when the product owns the state; pair it with `onValueChange`. */
  value?: string;
};

/**
 * A question answered by choosing one card, such as what the person wants to do in onboarding.
 * Each card holds a Radio named by its title and described by its description, and the whole card
 * takes the click. The group is a fieldset named by its legend, with one tab stop and the arrow
 * keys of a radio group.
 */
export function RadioCardGroup({
  className,
  columns = 1,
  defaultValue,
  disabled = false,
  disabledReason,
  error,
  hint,
  legend,
  legendHidden = false,
  name,
  onValueChange,
  optionalLabel,
  options,
  required = false,
  size = 'md',
  value,
}: RadioCardGroupProps) {
  const baseId = useId();
  const legendId = `${baseId}-legend`;
  const hintId = `${baseId}-hint`;
  const errorId = `${baseId}-error`;
  const [ownValue, setOwnValue] = useState(defaultValue ?? '');
  const current = value ?? ownValue;
  const describedBy = [hint ? hintId : undefined, error ? errorId : undefined]
    .filter(Boolean)
    .join(' ');
  return (
    <fieldset className={cn('m-0 flex min-w-0 flex-col gap-2 border-0 p-0', className)}>
      <legend id={legendId} className="mb-1 p-0">
        {legendHidden ? (
          <VisuallyHidden>{legend}</VisuallyHidden>
        ) : (
          <Text as="span" variant="label" className="inline-flex items-baseline gap-1">
            {legend}
            <FieldMark required={required} optionalLabel={optionalLabel} />
          </Text>
        )}
      </legend>
      {/* The options read the group's own width, so the columns never squeeze into a sheet. */}
      <div className="@container">
        <RadioGroup.Root
          name={name}
          required={required}
          value={current}
          onValueChange={(next) => {
            if (value === undefined) setOwnValue(next);
            onValueChange?.(next);
          }}
          aria-labelledby={legendId}
          aria-describedby={describedBy || undefined}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          className={cn(
            'grid gap-3',
            columns === 2 && '@regular:grid-cols-2',
            columns === 3 && '@regular:grid-cols-3',
          )}
        >
          {options.map((option, index) => {
            const radioId = `${baseId}-${index}`;
            const descriptionId = `${radioId}-description`;
            const reason = disabled ? disabledReason : option.disabledReason;
            const optionDisabled = disabled || option.disabled === true;
            const checked = current === option.value;
            const disabledProps: RadioDisabledProps = optionDisabled
              ? { disabled: true, disabledReason: reason ?? '' }
              : {};
            return (
              <Card
                key={option.value}
                tone={checked ? 'selected' : 'default'}
                padding={size === 'sm' ? 'sm' : 'md'}
                className={cn(
                  'relative transition-control',
                  // The card rings itself when its radio has keyboard focus, in place of the circle.
                  'has-[:focus-visible]:outline-(length:--mk-border-width-focus) has-[:focus-visible]:outline-offset-(--mk-offset-focus) has-[:focus-visible]:outline-action has-[:focus-visible]:outline-solid',
                  optionDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
                  !optionDisabled && !checked && 'hover:border-fg-subtle',
                )}
              >
                <div className="flex items-start gap-3">
                  {/* Above the label's overlay, so the tooltip of a disabled radio still opens. */}
                  <span
                    className={cn(
                      'relative z-10 flex h-lh shrink-0 items-center [&_[role=radio]:focus-visible]:outline-none',
                      size === 'sm' ? 'text-style-label' : 'text-style-title',
                    )}
                  >
                    <Radio
                      {...disabledProps}
                      id={radioId}
                      value={option.value}
                      invalid={Boolean(error)}
                      aria-describedby={option.description ? descriptionId : undefined}
                    />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    {/* The label's overlay covers the card, so a click anywhere on it checks the radio. */}
                    <Label
                      htmlFor={radioId}
                      disabled={optionDisabled}
                      className="items-center gap-2 after:absolute after:inset-0 after:rounded-card after:content-['']"
                    >
                      {option.icon && (
                        <Icon
                          icon={option.icon}
                          size="md"
                          tone={optionDisabled ? 'subtle' : 'muted'}
                        />
                      )}
                      <Text
                        as="span"
                        variant={size === 'sm' ? 'label' : 'title'}
                        tone={optionDisabled ? 'subtle' : 'default'}
                      >
                        {option.label}
                      </Text>
                    </Label>
                    {option.description && (
                      <Text id={descriptionId} variant="bodySm" tone="muted">
                        {option.description}
                      </Text>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </RadioGroup.Root>
      </div>
      {hint && (
        <FieldMessage id={hintId} tone="helper">
          {hint}
        </FieldMessage>
      )}
      {error && (
        <FieldMessage id={errorId} tone="error">
          {error}
        </FieldMessage>
      )}
    </fieldset>
  );
}
