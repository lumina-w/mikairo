import type { LucideIcon } from 'lucide-react';
import { useId } from 'react';
import type { CheckboxDisabledProps } from '@/components/atoms/checkbox/checkbox';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { CheckboxField } from '@/components/molecules/checkbox-field/checkbox-field';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

export interface CheckboxGroupOption {
  /** A line under the label, such as what the option covers. */
  description?: string;
  /** A Lucide icon drawn before the label; decorative, since the label names the option. */
  icon?: LucideIcon;
  /** The visible label, passed by the product in its language. */
  label: string;
  /** The value reported to `onValueChange` and sent with the form, unique within the group. */
  value: string;
}

export interface CheckboxGroupLabels {
  /** The live counter under the options, such as "2 of 3 chosen"; shown only with `max`. */
  counter: (count: number, max: number) => string;
  /** Why an unchecked option is blocked once `max` options are checked, shown in its tooltip. */
  maxReached: string;
}

export type CheckboxGroupColumns = 1 | 2;

/** A disabled group keeps every option focusable and inert, and says why in each tooltip. */
export type CheckboxGroupDisabledProps =
  | {
      /** Blocks every option: they stay focusable but inert. It then needs `disabledReason`. */
      disabled?: false;
      /** Why the whole group is disabled, shown in the tooltip of each option. */
      disabledReason?: never;
    }
  | {
      /** Blocks every option: they stay focusable but inert. It then needs `disabledReason`. */
      disabled: true;
      /** Why the whole group is disabled, shown in the tooltip of each option. */
      disabledReason: string;
    };

export type CheckboxGroupProps = CheckboxGroupDisabledProps & {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** One column, or two from the `md` breakpoint up (one below it). */
  columns?: CheckboxGroupColumns;
  /** The error, which marks the group invalid, describes it and is announced. */
  error?: string;
  /** A hint under the legend that describes the group. */
  hint?: string;
  /** The counter and the reason an option is blocked at the maximum. */
  labels: CheckboxGroupLabels;
  /** The question the options answer, which names the group. */
  legend: string;
  /** Hides the legend on screen and keeps it as the group's name, when a heading already asks. */
  legendHidden?: boolean;
  /** The most options that can be checked; at it the unchecked ones are blocked. */
  max?: number;
  /** The form field name shared by every checkbox. */
  name: string;
  /** Called with the checked values, in the order they were checked. */
  onValueChange: (values: string[]) => void;
  /** The options, each a checkbox with its label. */
  options: CheckboxGroupOption[];
  /** The checked values. */
  value: string[];
};

const columnClasses: Record<CheckboxGroupColumns, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 @regular:grid-cols-2',
};

/**
 * Several answers to one question, such as the life areas to work on: a fieldset whose legend
 * names the group, one CheckboxField per option and, with `max`, a live counter. Once `max`
 * options are checked, the unchecked ones stay focusable but inert and their tooltip says why.
 */
export function CheckboxGroup({
  className,
  columns = 1,
  disabled = false,
  disabledReason,
  error,
  hint,
  labels,
  legend,
  legendHidden = false,
  max,
  name,
  onValueChange,
  options,
  value,
}: CheckboxGroupProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  const atMax = max !== undefined && value.length >= max;

  const blockedReason = (checked: boolean) => {
    if (disabled) return disabledReason;
    return atMax && !checked ? labels.maxReached : undefined;
  };

  return (
    <fieldset
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
      className={cn('m-0 min-w-0 border-0 p-0', className)}
    >
      <legend className={cn('p-0', !legendHidden && 'mb-1')}>
        {legendHidden ? (
          <VisuallyHidden>{legend}</VisuallyHidden>
        ) : (
          <Text as="span" variant="label">
            {legend}
          </Text>
        )}
      </legend>
      {/* Only two columns ask their width: a container would keep one column from sizing to its options. */}
      <div className={cn('flex flex-col gap-2', columns === 2 && '@container')}>
        {hint && <FieldMessage id={hintId}>{hint}</FieldMessage>}
        <div className={cn('grid gap-x-4 gap-y-1', columnClasses[columns])}>
          {options.map((option) => {
            const checked = value.includes(option.value);
            const reason = blockedReason(checked);
            const disabledProps: CheckboxDisabledProps = reason
              ? { disabled: true, disabledReason: reason }
              : {};
            return (
              <CheckboxField
                key={option.value}
                {...disabledProps}
                checked={checked}
                onChange={(event) =>
                  onValueChange(
                    event.currentTarget.checked
                      ? [...value, option.value]
                      : value.filter((item) => item !== option.value),
                  )
                }
                name={name}
                value={option.value}
                helper={option.description}
              >
                {option.icon ? (
                  <span className="inline-flex items-center gap-2">
                    <Icon icon={option.icon} size="sm" />
                    {option.label}
                  </span>
                ) : (
                  option.label
                )}
              </CheckboxField>
            );
          })}
        </div>
        {max !== undefined && (
          <Text variant="caption" tone="muted" aria-live="polite" data-part="counter">
            {labels.counter(value.length, max)}
          </Text>
        )}
        {error && (
          <FieldMessage id={errorId} tone="error">
            {error}
          </FieldMessage>
        )}
      </div>
    </fieldset>
  );
}
