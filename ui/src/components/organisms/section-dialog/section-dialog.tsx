import { Check, Pencil } from 'lucide-react';
import { type FormEvent, type ReactNode, useId } from 'react';
import { Text } from '@/components/atoms/text/text';
import {
  Dialog,
  type DialogActions,
  type DialogHeadingLevel,
  type DialogSize,
} from '@/components/organisms/dialog/dialog';

export type SectionDialogMode = 'view' | 'edit';

/** One field of the section as it is saved now. */
export interface SectionDialogFact {
  /** What the field is, the same words as its label in the form, such as "Name". */
  label: string;
  /** What it holds, written for people, such as "4 March 1995" or "Not set". */
  value: ReactNode;
}

export interface SectionDialogEdit {
  /** The words of the button that leaves the form without saving, such as "Cancel". */
  cancelLabel: string;
  /** Every field of the section, filled in with what is saved. */
  children: ReactNode;
  /** The words of the button that opens the form, such as "Edit". */
  editLabel: string;
  /** Runs on Cancel; the product goes back to `view`, asking first over unsaved changes. */
  onCancel: () => void;
  /** Runs on the edit button; the product changes `mode` to `edit`. */
  onEdit: () => void;
  /** Runs on Save or Enter; the product saves every field and goes back to `view`. */
  onSave: () => void;
  /** Disables Save, and Enter, with this reason in a tooltip, such as "Only online". */
  saveDisabledReason?: string;
  /** The words of the button that saves every field, such as "Save". */
  saveLabel: string;
  /** Shows the save under way and blocks closing with this reason, such as "Saving your profile". */
  savingReason?: string;
  /** The title while editing, such as "Edit profile". */
  title: string;
}

export interface SectionDialogProps {
  /**
   * The actions while reading, from the main one down, for a detail with no form of its own, such
   * as "See the habit"; with `edit` the Edit button takes their place.
   */
  actions?: DialogActions;
  /** A Banner over the facts or the fields, such as a failed save or an email to confirm. */
  banner?: ReactNode;
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /** One sentence under the title that says what the section is for; it describes the dialog. */
  description?: string;
  /** What follows from the facts, under them while reading, such as the starting plan. */
  details?: ReactNode;
  /** The form of the section and its words; left out, the section can only be read. */
  edit?: SectionDialogEdit;
  /** The fields of the section, in the order of the form. */
  facts: readonly SectionDialogFact[];
  /** The level of the title in the page outline: `h1` for a route shown as a dialog. */
  headingLevel?: DialogHeadingLevel;
  /** Renders the card in place, always open. Only for documentation previews. */
  inline?: boolean;
  /** What shows over the facts, such as the person's Avatar. */
  media?: ReactNode;
  /** `view` shows the facts, `edit` the form; the product owns it and opens on `view`. */
  mode?: SectionDialogMode;
  /** Runs when the person closes it: the X or Escape, from either mode. */
  onClose: () => void;
  /** Whether the dialog is shown; the product owns this state. */
  open: boolean;
  /** The widest the card gets: `md` 480 px or `lg` 640 px, the same in both modes. */
  size?: Exclude<DialogSize, 'sm'>;
  /** The name of the section, such as "Profile". */
  title: string;
}

/**
 * One section of Settings in one modal: it opens read only, with every field and what it holds, and
 * its Edit button turns the same card into a form with all the fields, saved together. It is a
 * Dialog, so it keeps the focus inside and only closes with its X or Escape.
 */
export function SectionDialog({
  actions: readActions,
  banner,
  closeLabel,
  description,
  details,
  edit,
  facts,
  headingLevel,
  inline,
  media,
  mode = 'view',
  onClose,
  open,
  size = 'md',
  title,
}: SectionDialogProps) {
  const formId = useId();
  const editing = mode === 'edit' && edit !== undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (edit?.savingReason === undefined && edit?.saveDisabledReason === undefined) edit?.onSave();
  };

  let actions: DialogActions | undefined = readActions;
  if (editing)
    actions = [
      {
        variant: 'primary',
        icon: Check,
        label: edit.saveLabel,
        // Through the form, so the button and Enter save the same way.
        onSelect: () => {
          const form = document.getElementById(formId);
          if (form instanceof HTMLFormElement) form.requestSubmit();
        },
        ...(edit.savingReason === undefined ? {} : { loadingReason: edit.savingReason }),
        ...(edit.saveDisabledReason === undefined
          ? {}
          : { disabledReason: edit.saveDisabledReason }),
      },
      { variant: 'ghost', label: edit.cancelLabel, onSelect: edit.onCancel },
    ];
  else if (edit)
    actions = [{ variant: 'primary', icon: Pencil, label: edit.editLabel, onSelect: edit.onEdit }];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      closeLabel={closeLabel}
      title={editing ? edit.title : title}
      size={size}
      {...(description === undefined ? {} : { description })}
      {...(headingLevel === undefined ? {} : { headingLevel })}
      {...(inline === undefined ? {} : { inline })}
      {...(actions === undefined ? {} : { actions })}
    >
      <div key={mode} data-mode={editing ? 'edit' : 'view'} className="flex flex-col gap-4">
        {banner}
        {editing ? (
          <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
            {edit.children}
            {/* Enter in a field submits only a form that has a submit button; Save is in the footer. */}
            <button type="submit" hidden tabIndex={-1} />
          </form>
        ) : (
          <>
            {media}
            <dl data-part="facts" className="m-0 flex flex-col">
              {facts.map((fact) => (
                <div
                  key={fact.label}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0"
                >
                  <dt>
                    <Text as="span" variant="bodySm" tone="muted">
                      {fact.label}
                    </Text>
                  </dt>
                  <dd className="m-0 min-w-0 wrap-anywhere">
                    <Text as="span" variant="body">
                      {fact.value}
                    </Text>
                  </dd>
                </div>
              ))}
            </dl>
            {details}
          </>
        )}
      </div>
    </Dialog>
  );
}
