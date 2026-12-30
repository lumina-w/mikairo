import {
  BottomSheet,
  Breadcrumb,
  Button,
  Link,
  Skeleton,
  SkeletonRegion,
  Banner,
  Stack,
  Tabs,
} from '@mikairo/ui';
import { type LucideIcon, RefreshCw } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { describeError } from '@/shared/api/describe-error';

export interface DetailTab {
  value: string;
  label: string;
  panel: ReactNode;
  /** Nothing to show in it: the tab is left out. */
  empty?: boolean;
}

export interface DetailAction {
  label: string;
  icon: LucideIcon;
  /** Runs once the detail is closed, so what it opens is never on top of the detail. */
  onSelect: () => void;
  disabledReason?: string | undefined;
}

/**
 * The detail of a card of Today, over the page (flow 08): where the thing sits, its content in tabs
 * and its main action. Only the link to the full detail leaves Today, so the path is plain text.
 * Render it while it is open; it goes in the body, out of the list the card is in.
 */
export function DetailDialog({
  title,
  path,
  tabs,
  action,
  detailTo,
  onClose,
}: {
  title: string;
  /** From the widest place to the narrowest, such as area, category and subcategory. */
  path: readonly string[];
  tabs: readonly DetailTab[];
  /** Left out when nothing can be done on the day on screen. */
  action?: DetailAction | undefined;
  detailTo: string;
  onClose: () => void;
}) {
  const { t } = useTranslation('today');
  const [chosen, setChosen] = useState<string>();
  const shown = tabs.filter((tab) => !tab.empty);
  const selected = shown.find((tab) => tab.value === chosen) ?? shown[0];
  const run = (next: DetailAction) => {
    flushSync(onClose);
    // The closed detail gives the focus back in a task of its own; what opens next takes it after.
    setTimeout(next.onSelect);
  };
  return createPortal(
    <BottomSheet
      open
      title={title}
      closeLabel={t('detail.close')}
      onClose={onClose}
      footer={
        <>
          <Link asChild variant="standalone" className="justify-center">
            <RouterLink to={detailTo}>{t('detail.full')}</RouterLink>
          </Link>
          {action ? (
            <Button
              type="button"
              icon={action.icon}
              onClick={() => run(action)}
              {...(action.disabledReason
                ? { disabled: true as const, disabledReason: action.disabledReason }
                : {})}
            >
              {action.label}
            </Button>
          ) : null}
        </>
      }
    >
      <Stack gap={3}>
        {path.length > 0 ? (
          <Breadcrumb label={t('detail.path')} items={path.map((label) => ({ label }))} />
        ) : null}
        {shown.length > 1 && selected ? (
          <Tabs
            aria-label={t('detail.tabs.name')}
            invalidLabel={t('detail.tabs.invalid')}
            size="sm"
            value={selected.value}
            onValueChange={setChosen}
            items={shown.map(({ value, label, panel }) => ({ value, label, panel }))}
          />
        ) : (
          selected?.panel
        )}
      </Stack>
    </BottomSheet>,
    document.body,
  );
}

/** What a tab shows while its data loads or when it could not: what is on the device stays under. */
export function DetailPanel({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  /** Null when nothing failed. */
  error: unknown;
  onRetry: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation('today');
  if (loading)
    return (
      <SkeletonRegion label={t('detail.loading')}>
        <Skeleton />
      </SkeletonRegion>
    );
  return (
    <Stack gap={3}>
      {error ? (
        <Banner
          tone="error"
          title={t('detail.failed')}
          dismissLabel={t('page.dismiss')}
          action={
            <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>
              {t('page.retry')}
            </Button>
          }
        >
          {describeError(error)}
        </Banner>
      ) : null}
      {children}
    </Stack>
  );
}
