import { Banner, Button, type ButtonDisabledProps, type ButtonLoadingProps } from '@mikairo/ui';
import { Archive, CalendarX2, Link2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useArchiveHabit } from '@/features/habits/use-habits';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';

/**
 * Broken calendar link (R14): the series of a linked habit no longer exists.
 * Offers relinking or archiving, since the kind of link never changes (R6). It
 * stays until the link is fixed, so the banner has no close button.
 */
export function BrokenLinkNotice({ habitId, habitTitle }: { habitId: string; habitTitle: string }) {
  const { t } = useTranslation(['settings', 'common']);
  const openForm = useOpenForm();
  const online = useOnline();
  const archive = useArchiveHabit();
  const offline: ButtonDisabledProps = online
    ? {}
    : { disabled: true, disabledReason: t('common:onlineOnly') };
  const archiving: ButtonLoadingProps = archive.isPending
    ? { loading: true, loadingReason: t('broken.archive') }
    : {};
  return (
    <Banner
      id={`broken-${habitId}`}
      tone="warning"
      icon={CalendarX2}
      title={t('broken.title', { habit: habitTitle })}
      action={
        <>
          <Button
            size="sm"
            icon={Link2}
            {...offline}
            onClick={() => openForm(`/habits/${habitId}/edit`)}
          >
            {t('broken.relink')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={Archive}
            {...offline}
            {...archiving}
            onClick={() => void archive.mutateAsync({ id: habitId, archive: true })}
          >
            {t('broken.archive')}
          </Button>
        </>
      }
    >
      {t('broken.body')}
    </Banner>
  );
}
