import { Check } from 'lucide-react';
import { type FormEvent, type ReactNode, useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Label } from '@/components/atoms/label/label';
import { Text } from '@/components/atoms/text/text';
import { Stepper, type StepperLabels } from '@/components/molecules/stepper/stepper';
import {
  BottomSheet,
  type BottomSheetInline,
} from '@/components/organisms/bottom-sheet/bottom-sheet';

/** The most minutes one run can log: one day. */
export const STOPWATCH_MAX_MINUTES = 1440;

/** Save runs while the log is written, or is blocked with a reason. */
export type StopwatchStopSaveProps =
  | { saveDisabled?: false; saveDisabledReason?: never; saving?: false; savingReason?: never }
  | {
      /** Blocks Save, such as when the run was closed elsewhere; it then needs `saveDisabledReason`. */
      saveDisabled: true;
      /** Why the log cannot be saved, such as "The run was closed on another device". */
      saveDisabledReason: string;
      saving?: false;
      savingReason?: never;
    }
  | {
      saveDisabled?: false;
      saveDisabledReason?: never;
      /** Shows a spinner on Save and blocks it while the log is written. */
      saving: true;
      /** What is running, such as "Saving the log". */
      savingReason: string;
    };

export type StopwatchStopSheetProps = StopwatchStopSaveProps & {
  /** A Banner over the fields, such as the error of a rejected stop. */
  banner?: ReactNode;
  /** Names the action that goes back to the run, such as "Back". */
  cancelLabel: string;
  /**
   * The fields after the minutes, in order: the main value when the minutes are the extra unit
   * (a NumberWithUnit), the moment of a repeatable habit (a ChipGroup) and the note (a FormField).
   */
  children?: ReactNode;
  /** The accessible name of the close button, such as "Close". */
  closeLabel: string;
  /** Renders the sheet in place for documentation previews only; see BottomSheet. */
  inline?: BottomSheetInline;
  /** The BCP 47 locale of the minutes. */
  locale?: string;
  /** What the run measured, said once over the fields, such as "You timed 23 minutes of Read". */
  measured: string;
  /** The minutes to log, from 1 to 1440, starting at the measured ones. */
  minutes: number;
  /** Names the minutes field, such as "Minutes to log". */
  minutesLabel: string;
  /** The names of the stepper's buttons and limits, in the product's language. */
  minutesLabels: StepperLabels;
  /** Says the minutes with their unit for the stepper, such as "23 minutes". */
  minutesValueText: (formatted: string, value: number) => string;
  /** Runs when the person goes back to the run: Back, the X, Escape or a swipe. */
  onClose: () => void;
  /** Runs when the person changes the minutes. */
  onMinutesChange: (minutes: number) => void;
  /** Runs on Save, or on Enter in a field; the product writes the log and closes the sheet. */
  onSave: () => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** Names the action that writes the log, such as "Save". */
  saveLabel: string;
  /** The title of the sheet, such as "Log the run". */
  title: string;
};

/**
 * The sheet that closes a stopwatch run: it says what the run measured, lets the person confirm
 * or adjust the minutes, from 1 to 1440, and takes the other fields of the log the product passes.
 * Save writes the log on the day the run started; Back returns to the run, which keeps going.
 */
export function StopwatchStopSheet({
  banner,
  cancelLabel,
  children,
  closeLabel,
  inline,
  locale,
  measured,
  minutes,
  minutesLabel,
  minutesLabels,
  minutesValueText,
  onClose,
  onMinutesChange,
  onSave,
  open,
  saveDisabled,
  saveDisabledReason,
  saveLabel,
  saving,
  savingReason,
  title,
}: StopwatchStopSheetProps) {
  const formId = useId();
  const minutesId = useId();
  const blocked = saveDisabled
    ? { disabled: true as const, disabledReason: saveDisabledReason }
    : saving
      ? { loading: true as const, loadingReason: savingReason }
      : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!saveDisabled && !saving) onSave();
  };

  return (
    <BottomSheet
      open={open}
      inline={inline}
      title={title}
      closeLabel={closeLabel}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="submit" form={formId} icon={Check} {...blocked}>
            {saveLabel}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4 pb-1">
        {banner}
        <Text as="p" variant="body">
          {measured}
        </Text>
        <div className="flex flex-col gap-2">
          <Label htmlFor={minutesId}>{minutesLabel}</Label>
          <Stepper
            id={minutesId}
            value={minutes}
            onValueChange={onMinutesChange}
            min={1}
            max={STOPWATCH_MAX_MINUTES}
            labels={minutesLabels}
            valueText={minutesValueText}
            locale={locale}
            size="lg"
          />
        </div>
        {children}
      </form>
    </BottomSheet>
  );
}
