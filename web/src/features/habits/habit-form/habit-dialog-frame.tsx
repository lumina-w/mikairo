import { StepDialog, Text } from '@mikairo/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import type { DialogTab } from '@/features/habits/habit-form/form-pages';
import type { HabitFormTabs } from '@/features/habits/habit-form/habit-form';

/** From here on the dialog is a card with its tabs, wide enough to join the short pages. */
export const WIDE_DIALOG = '(min-width: 48rem)';

const TAB_COPY = {
  place: 'create.dialog.tabs.place',
  name: 'create.dialog.tabs.name',
  frequency: 'create.dialog.tabs.frequency',
  measure: 'create.dialog.tabs.measure',
  reminders: 'create.dialog.tabs.reminders',
} as const satisfies Record<DialogTab, string>;

/** The dialog that creates and edits a habit: its tabs, and the title of the page on screen. */
export function HabitDialogFrame({
  title,
  pageTitle,
  hint,
  tabs,
  onBack,
  onClose,
  busy,
  banner,
  actions,
  onSubmit,
  children,
}: {
  title: string;
  /** Left out when the tab already says it. */
  pageTitle: string | undefined;
  /** What the fields of the page mean, in a sentence. */
  hint?: string | undefined;
  tabs: HabitFormTabs;
  onBack: (() => void) | undefined;
  onClose: () => void;
  busy: boolean;
  banner: ReactNode;
  actions: ReactNode;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation('habitForm');
  const position = tabs.items.findIndex(({ value }) => value === tabs.open);
  return (
    <StepDialog
      open
      title={title}
      closeLabel={t('create.close')}
      onClose={onClose}
      closeDisabledReason={busy ? t('create.saving') : undefined}
      busy={busy}
      progress={{
        name: t('create.dialog.steps'),
        label: t('create.dialog.progress', {
          step: position + 1,
          total: tabs.items.length,
          name: t(TAB_COPY[tabs.open]),
        }),
      }}
      step={tabs.open}
      onStepChange={(value) => {
        const chosen = tabs.items.find((item) => item.value === value);
        if (chosen) tabs.onOpen(chosen.value);
      }}
      steps={tabs.items.map(({ value, done, locked }) => ({
        value,
        label: t(TAB_COPY[value]),
        doneLabel: done ? t('create.dialog.done') : undefined,
        ...blockedBy(locked ? t('create.dialog.locked') : undefined),
      }))}
      {...(onBack ? { back: { label: t('create.back'), onBack } } : {})}
      banner={banner}
      actions={actions}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {pageTitle ? (
        <Text as="h3" variant="label">
          {tabs.parts > 1
            ? t('create.dialog.part', { title: pageTitle, part: tabs.part, parts: tabs.parts })
            : pageTitle}
        </Text>
      ) : null}
      {hint ? (
        <Text as="p" variant="bodySm" tone="muted">
          {hint}
        </Text>
      ) : null}
      {children}
    </StepDialog>
  );
}
