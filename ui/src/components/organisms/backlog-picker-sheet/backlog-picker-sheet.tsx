import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, type ButtonDisabledProps } from '@/components/atoms/button/button';
import type { CheckboxDisabledProps } from '@/components/atoms/checkbox/checkbox';
import type { InputDisabledProps } from '@/components/atoms/input/input';
import { Text } from '@/components/atoms/text/text';
import { CheckboxField } from '@/components/molecules/checkbox-field/checkbox-field';
import { InlineTextField } from '@/components/molecules/inline-text-field/inline-text-field';
import {
  BottomSheet,
  type BottomSheetInline,
} from '@/components/organisms/bottom-sheet/bottom-sheet';

/** The most items one session plan holds, as the API takes (`plan_limit_reached` past it). */
export const BACKLOG_PICKER_PLAN_LIMIT = 20;

/** One pending backlog item the person can add to the plan. */
export interface BacklogPickerSheetItem {
  /** The backlog item's id, reported to `onValueChange` and `onAdd`. */
  id: string;
  /** The item's title (`BacklogItem.title`), which names its checkbox. */
  title: string;
}

/** The pending items of one stage of the backlog, in the backlog's order. */
export interface BacklogPickerSheetGroup {
  /** A stable key for the group, such as the stage id. */
  id: string;
  /** The pending items of the stage that are not in the plan yet. */
  items: BacklogPickerSheetItem[];
  /** The stage title, which names the group, or the product's word for items with no stage. */
  title: string;
}

/** The texts of the field that writes a new backlog item, translated by the product. */
export interface BacklogPickerSheetNewItemField {
  /** The accessible text of the counter, such as "17 of 120 characters". */
  counterLabel: (length: number, maxLength: number) => string;
  /** A message from the product that refuses the title, such as the backlog limit. */
  error?: string;
  /** A short visible hint under the field, such as "Enter adds it to the backlog and the plan". */
  helper?: string;
  /** Names the field, such as "New item". */
  label: string;
  /** The most characters of an item title; 120 by default, as the API takes. */
  maxLength?: number;
  /** An example of a title in `fg-subtle`, such as "Write a new item". */
  placeholder: string;
  /** Shown as an error when Enter is pressed with a blank title. */
  tooShortMessage: string;
}

/** The field that writes a new item, which needs the network, or no field at all. */
export type BacklogPickerSheetNewItemProps =
  | {
      /** Blocks the new item field while it stays focusable, such as offline; it needs a reason. */
      newItemDisabled?: never;
      /** Why a new item cannot be written now, such as "Connect to write a new item". */
      newItemDisabledReason?: never;
      /** The texts of the new item field; left out, the sheet has no field. */
      newItemField?: never;
      /** Runs on Enter with the new title, trimmed; the product writes it with this session. */
      onCreateItem?: never;
    }
  | {
      newItemDisabled?: false;
      newItemDisabledReason?: never;
      newItemField: BacklogPickerSheetNewItemField;
      onCreateItem: (title: string) => void;
    }
  | {
      newItemDisabled: true;
      newItemDisabledReason: string;
      newItemField: BacklogPickerSheetNewItemField;
      onCreateItem: (title: string) => void;
    };

export type BacklogPickerSheetProps = BacklogPickerSheetNewItemProps & {
  /** The Add button in words from the number picked, such as `(n) => \`Add ${n} items\``. */
  addLabel: (count: number) => string;
  /** Why Add does nothing while no item is picked, such as "Pick at least one item". */
  addDisabledReason: string;
  /** Names the action that closes without adding, such as "Cancel". */
  cancelLabel: string;
  /** The accessible name of the close button, such as "Close". */
  closeLabel: string;
  /** The plan count in words, such as `(count, limit) => \`${count} of ${limit} in the plan\``. */
  countLabel: (count: number, limit: number) => string;
  /** The items picked when the sheet opens and owns them; none by default. */
  defaultValue?: string[];
  /** One sentence under the title, such as the habit's name. */
  description?: string;
  /** The line shown when the backlog has no pending item left to add, such as "Nothing pending". */
  emptyLabel: string;
  /** The habit's pending backlog items not yet in the plan, grouped by stage. */
  groups: BacklogPickerSheetGroup[];
  /** Renders the sheet in place for documentation previews only; see BottomSheet. */
  inline?: BottomSheetInline;
  /** The most items of the plan; `BACKLOG_PICKER_PLAN_LIMIT` (20) by default. */
  limit?: number;
  /** Why an item cannot be added once the plan is full, the text of `plan_limit_reached`. */
  limitReason: string;
  /** The BCP 47 locale of the new item field's counter, such as `es-CO`. */
  locale?: string;
  /** Runs on Add with the ids picked, in the order of the backlog; the product closes the sheet. */
  onAdd: (ids: string[]) => void;
  /** Runs on Cancel, the X, Escape or a swipe; nothing is added. */
  onClose: () => void;
  /** Runs with the ids picked, in the order of the backlog, each time one is ticked or unticked. */
  onValueChange?: (ids: string[]) => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** How many items the plan already holds, moved items included. */
  plannedCount: number;
  /** What the sheet does, such as "Add from the backlog"; the dialog's name. */
  title: string;
  /** The ids picked, when the product owns them; pair it with `onValueChange`. */
  value?: string[];
};

/**
 * The sheet that adds items of the habit's backlog to a focus session's plan: its pending items,
 * grouped by stage, each with a checkbox, and a live count of the plan against its limit of 20.
 * Once the plan would be full, the items not picked stay focusable but inert and say why. A field
 * at the end writes a new item into the backlog and the plan, online only.
 */
export function BacklogPickerSheet(props: BacklogPickerSheetProps) {
  const {
    addDisabledReason,
    addLabel,
    cancelLabel,
    closeLabel,
    countLabel,
    defaultValue,
    description,
    emptyLabel,
    groups,
    inline,
    limit = BACKLOG_PICKER_PLAN_LIMIT,
    limitReason,
    locale,
    onAdd,
    onClose,
    onValueChange,
    open,
    plannedCount,
    title,
    value,
  } = props;
  const [ownValue, setOwnValue] = useState<string[]>(defaultValue ?? []);
  // Each time the sheet opens, a sheet that owns its picks starts again from its defaults.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOwnValue(defaultValue ?? []);
  }

  const order = groups.flatMap((group) => group.items.map((item) => item.id));
  // Only items still listed count, in the backlog's order, whatever order they were ticked in.
  const chosen = new Set(value ?? ownValue);
  const picked = order.filter((id) => chosen.has(id));
  const count = plannedCount + picked.length;
  const full = count >= limit;
  const empty = order.length === 0;

  const change = (id: string, checked: boolean) => {
    const set = new Set(picked);
    if (checked) set.add(id);
    else set.delete(id);
    const next = order.filter((itemId) => set.has(itemId));
    if (value === undefined) setOwnValue(next);
    onValueChange?.(next);
  };

  const newItemReason = props.newItemDisabled
    ? props.newItemDisabledReason
    : full
      ? limitReason
      : undefined;
  const newItemBlocked: InputDisabledProps = newItemReason
    ? { disabled: true, disabledReason: newItemReason }
    : {};
  const addBlocked: ButtonDisabledProps =
    picked.length === 0 ? { disabled: true, disabledReason: addDisabledReason } : {};
  const itemBlocked = (checked: boolean): CheckboxDisabledProps =>
    full && !checked ? { disabled: true, disabledReason: limitReason } : {};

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
          <Button
            icon={Plus}
            fullWidth
            {...addBlocked}
            onClick={() => {
              if (picked.length > 0) onAdd(picked);
            }}
          >
            {addLabel(picked.length)}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-1">
        <Text variant="caption" tone="muted" aria-live="polite" data-part="count">
          {countLabel(count, limit)}
        </Text>
        {empty ? (
          <Text variant="bodySm" tone="muted" data-part="empty">
            {emptyLabel}
          </Text>
        ) : (
          groups
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <fieldset key={group.id} className="m-0 min-w-0 border-0 p-0">
                <legend className="mb-1 p-0">
                  <Text as="span" variant="label">
                    {group.title}
                  </Text>
                </legend>
                <div className="flex flex-col gap-1">
                  {group.items.map((item) => {
                    const checked = chosen.has(item.id);
                    return (
                      <CheckboxField
                        key={item.id}
                        {...itemBlocked(checked)}
                        checked={checked}
                        value={item.id}
                        onChange={(event) => change(item.id, event.currentTarget.checked)}
                      >
                        {item.title}
                      </CheckboxField>
                    );
                  })}
                </div>
              </fieldset>
            ))
        )}
        {props.newItemField && (
          <InlineTextField
            mode="add"
            {...newItemBlocked}
            label={props.newItemField.label}
            placeholder={props.newItemField.placeholder}
            helper={props.newItemField.helper}
            error={props.newItemField.error}
            counterLabel={props.newItemField.counterLabel}
            tooShortMessage={props.newItemField.tooShortMessage}
            maxLength={props.newItemField.maxLength ?? 120}
            locale={locale}
            onSubmit={props.onCreateItem}
          />
        )}
      </div>
    </BottomSheet>
  );
}
