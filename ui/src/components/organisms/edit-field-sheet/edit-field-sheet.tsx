import { Check } from 'lucide-react';
import { type FormEvent, type ReactNode, useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import {
  BottomSheet,
  type BottomSheetInline,
} from '@/components/organisms/bottom-sheet/bottom-sheet';

/** Save runs while the change is written, or is blocked with a reason. */
export type EditFieldSaveProps =
  | { saveDisabled?: false; saveDisabledReason?: never; saving?: false; savingReason?: never }
  | {
      /** Blocks Save, such as while offline; it then needs `saveDisabledReason`. */
      saveDisabled: true;
      /** Why the change cannot be saved, such as "You are offline". */
      saveDisabledReason: string;
      saving?: false;
      savingReason?: never;
    }
  | {
      saveDisabled?: false;
      saveDisabledReason?: never;
      /** Shows a spinner on Save and blocks it while the change is written. */
      saving: true;
      /** What is running, such as "Saving your name". */
      savingReason: string;
    };

export type EditFieldSheetProps = EditFieldSaveProps & {
  /** A Banner over the field, such as the error of a change made on another device. */
  banner?: ReactNode;
  /** Names the action that closes without saving, such as "Cancel". */
  cancelLabel: string;
  /** The one field, with its label, validation and messages, such as a FormField. */
  children: ReactNode;
  /** The accessible name of the close button, such as "Close". */
  closeLabel: string;
  /** One sentence under the title, such as what changes when the answer is saved. */
  description?: string;
  /** Renders the sheet in place for documentation previews only; see BottomSheet. */
  inline?: BottomSheetInline;
  /** Runs on Cancel, the X, Escape or a swipe; nothing is saved. */
  onClose: () => void;
  /** Runs on Save, or on Enter in the field; the product checks it, writes it and closes. */
  onSave: () => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** Names the action that writes the change, such as "Save". */
  saveLabel: string;
  /** What is edited, such as "Name" or "Week start day". */
  title: string;
};

/**
 * The sheet that edits one detail of the profile or the preferences: the field the product
 * passes, a Cancel and a Save. Each detail saves on its own, so a sheet never holds two fields.
 */
export function EditFieldSheet({
  banner,
  cancelLabel,
  children,
  closeLabel,
  description,
  inline,
  onClose,
  onSave,
  open,
  saveDisabled,
  saveDisabledReason,
  saveLabel,
  saving,
  savingReason,
  title,
}: EditFieldSheetProps) {
  const formId = useId();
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
      description={description}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" fullWidth onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="submit" form={formId} icon={Check} fullWidth {...blocked}>
            {saveLabel}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4 pb-1">
        {banner}
        {children}
      </form>
    </BottomSheet>
  );
}
