import { Download, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Divider } from '@/components/atoms/divider/divider';
import {
  FeatureList,
  type FeatureListItem,
} from '@/components/molecules/feature-list/feature-list';
import {
  BottomSheet,
  type BottomSheetInline,
} from '@/components/organisms/bottom-sheet/bottom-sheet';

/** Delete runs while the account is closed, or is blocked with a reason. */
export type DeletionSheetDeleteProps =
  | {
      deleteDisabled?: false;
      deleteDisabledReason?: never;
      deleting?: false;
      deletingReason?: never;
    }
  | {
      /** Blocks Delete until the person confirms; it then needs `deleteDisabledReason`. */
      deleteDisabled: true;
      /** Why the account cannot be deleted yet, such as "Type your email to confirm". */
      deleteDisabledReason: string;
      deleting?: false;
      deletingReason?: never;
    }
  | {
      deleteDisabled?: false;
      deleteDisabledReason?: never;
      /** Shows a spinner on Delete and blocks it while the account is closed. */
      deleting: true;
      /** What is running, such as "Deleting your account". */
      deletingReason: string;
    };

/** The way to keep a copy before deleting: the export of Settings › Privacy. */
export interface DeletionSheetExportFirst {
  /** Names the action, such as "Export first". */
  label: string;
  /** Runs on the action; the product starts the export or goes to it. */
  onClick: () => void;
}

export type DeletionSheetProps = DeletionSheetDeleteProps & {
  /** A Banner over the list, such as a failed sign-in or an email that does not match. */
  banner?: ReactNode;
  /** Names the action that keeps the account, such as "Keep my account". */
  cancelLabel: string;
  /**
   * The confirmation fields, in order: signing in again (a password FormField, or a Google
   * ProviderButton for an account without a password) and the email typed (a FormField).
   */
  children: ReactNode;
  /** The accessible name of the close button, such as "Close". */
  closeLabel: string;
  /** Names the action that deletes, such as "Delete account". */
  deleteLabel: string;
  /** What happens, in one sentence, such as when the account is deleted for good. */
  description: string;
  /** Offers to export the data before deleting it. */
  exportFirst?: DeletionSheetExportFirst;
  /** Renders the sheet in place for documentation previews only; see BottomSheet. */
  inline?: BottomSheetInline;
  /** What is deleted, two to four points, such as the habits and logs, goals and coins. */
  items: FeatureListItem[];
  /** Runs on Keep, the X, Escape or a swipe; nothing changes. */
  onClose: () => void;
  /** Runs on Delete, or on Enter in a field; the product checks, deletes and signs out. */
  onDelete: () => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** The title of the sheet, such as "Delete your account?". */
  title: string;
};

/**
 * The sheet that deletes the account: what is deleted, a way to export first, then the person
 * signs in again and types the email before Delete. The account closes at once and is purged
 * after the grace days; signing in within them offers to cancel the deletion.
 */
export function DeletionSheet({
  banner,
  cancelLabel,
  children,
  closeLabel,
  deleteDisabled,
  deleteDisabledReason,
  deleteLabel,
  deleting,
  deletingReason,
  description,
  exportFirst,
  inline,
  items,
  onClose,
  onDelete,
  open,
  title,
}: DeletionSheetProps) {
  const formId = useId();
  const blocked = deleteDisabled
    ? { disabled: true as const, disabledReason: deleteDisabledReason }
    : deleting
      ? { loading: true as const, loadingReason: deletingReason }
      : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!deleteDisabled && !deleting) onDelete();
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
          <Button type="submit" form={formId} variant="danger" icon={Trash2} fullWidth {...blocked}>
            {deleteLabel}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4 pb-1">
        {banner}
        <FeatureList items={items} density="compact" />
        {exportFirst && (
          <div>
            <Button variant="secondary" icon={Download} onClick={exportFirst.onClick}>
              {exportFirst.label}
            </Button>
          </div>
        )}
        <Divider />
        {children}
      </form>
    </BottomSheet>
  );
}
