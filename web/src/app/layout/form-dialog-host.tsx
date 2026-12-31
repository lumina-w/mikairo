import { ConfirmDialog } from '@mikairo/ui';
import { Trash2, TriangleAlert } from 'lucide-react';
import { type ComponentType, lazy, Suspense, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { matchPath, useBlocker, useLocation, useNavigate } from 'react-router';
import { formDialogOf } from '@/shared/hooks/use-form-dialog';
import { i18n } from '@/shared/i18n/i18n';

/** What every form shown over a screen receives. */
export interface FormDialogProps {
  /** The `:id` of the address, for an edit. */
  id: string | undefined;
  /** Every parameter of the address, such as the year and the quarter of a review. */
  path: Readonly<Record<string, string | undefined>>;
  /** The query of the address. */
  params: URLSearchParams;
  /** Asks to close; the host asks first when something would be lost. */
  onClose: () => void;
  /** Tells whether closing now loses what the person filled in. */
  onDirtyChange: (dirty: boolean) => void;
  /** Closes once saved, without asking. */
  onSaved: () => void;
}

const GoalFormDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/goals/goal-form-dialog'),
    i18n.loadNamespaces(['goals', 'habitForm']),
  ]);
  return { default: module.GoalFormDialog };
});

const HabitFormDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/habits/habit-form/habit-form-dialog'),
    i18n.loadNamespaces(['habitForm', 'onboarding', 'settings', 'auth']),
  ]);
  return { default: module.HabitFormDialog };
});

const HabitEditDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/habits/habit-edit/habit-edit-dialog'),
    i18n.loadNamespaces(['habitForm', 'habitDetail', 'categories', 'onboarding']),
  ]);
  return { default: module.HabitEditDialog };
});

const ObjectiveFormDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/vision/objective-form-dialog'),
    i18n.loadNamespaces(['vision', 'goals', 'habitForm']),
  ]);
  return { default: module.ObjectiveFormDialog };
});

const CoverFormDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/vision/cover-form-dialog'),
    i18n.loadNamespaces(['vision']),
  ]);
  return { default: module.CoverFormDialog };
});

const ReviewDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/vision/review-dialog'),
    i18n.loadNamespaces(['vision', 'goals', 'habitForm', 'savings', 'tasks']),
  ]);
  return { default: module.ReviewDialog };
});

const NotificationsDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/notifications/notifications-dialog'),
    i18n.loadNamespaces(['settings', 'report']),
  ]);
  return { default: module.NotificationsDialog };
});

const forms: readonly {
  path: string;
  Form: ComponentType<FormDialogProps>;
  /** Its query is the part of it on screen, so another one keeps the same dialog open. */
  inParts?: boolean;
}[] = [
  { path: '/habits/new', Form: HabitFormDialog },
  { path: '/habits/:id/edit', Form: HabitEditDialog },
  { path: '/goals/new', Form: GoalFormDialog },
  { path: '/vision/edit', Form: CoverFormDialog },
  { path: '/vision/objectives/new', Form: ObjectiveFormDialog },
  { path: '/vision/objectives/:id/edit', Form: ObjectiveFormDialog },
  { path: '/goals/:id/edit', Form: GoalFormDialog },
  // Not forms, but the same dialog over any screen (flow 25; flow 18, decision 9).
  { path: '/vision/review/:year/:quarter', Form: ReviewDialog, inParts: true },
  { path: '/notifications', Form: NotificationsDialog },
];

/**
 * Shows the form of the current history entry over the screen (`useOpenForm`). Leaving it with
 * something filled in, by its X, Escape or the browser's Back, asks first.
 */
export function FormDialogHost() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const dirty = useRef(false);
  const open = formDialogOf(location.state);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const current = formDialogOf(currentLocation.state)?.form;
    return (
      dirty.current && current !== undefined && formDialogOf(nextLocation.state)?.form !== current
    );
  });

  const address = open && new URL(open.form, window.location.origin);
  const match = forms
    .map(({ path, ...form }) => ({
      ...form,
      found: address && matchPath(path, address.pathname),
    }))
    .find(({ found }) => found);
  if (!open || !address || !match) return null;

  const close = () => {
    if (open.pushed) void navigate(-1);
    else void navigate(location.pathname + location.search, { replace: true });
  };
  const { Form, found, inParts } = match;
  return (
    <>
      <Suspense fallback={null}>
        <Form
          key={inParts ? address.pathname : open.form}
          id={found?.params.id}
          path={found?.params ?? {}}
          params={address.searchParams}
          onClose={close}
          onDirtyChange={(next) => {
            dirty.current = next;
          }}
          onSaved={() => {
            dirty.current = false;
            close();
          }}
        />
      </Suspense>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        tone="destructive"
        icon={TriangleAlert}
        title={t('formDialog.discardTitle')}
        closeLabel={t('formDialog.close')}
        cancelLabel={t('formDialog.keep')}
        confirmLabel={t('formDialog.discard')}
        confirmIcon={Trash2}
        onCancel={() => blocker.reset?.()}
        onConfirm={() => {
          dirty.current = false;
          blocker.proceed?.();
        }}
      >
        {t('formDialog.discardBody')}
      </ConfirmDialog>
    </>
  );
}
