import {
  Banner,
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
  toast,
} from '@mikairo/ui';
import { CalendarX2, Link2, Unlink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useArchiveHabit, useUpdateHabit } from '@/features/habits/use-habits';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';

/**
 * Broken calendar link (R14): the series of a linked habit no longer exists.
 * Offers relinking, converting to a free habit or archiving. It stays until
 * the link is fixed, so the banner has no close button.
 */
export function BrokenLinkNotice({ habitId, habitTitle }: { habitId: string; habitTitle: string }) {
  const { t } = useTranslation(['settings', 'common']);
  const openForm = useOpenForm();
  const online = useOnline();
  const update = useUpdateHabit();
  const archive = useArchiveHabit();
  const offline: ButtonDisabledProps = online
    ? {}
    : { disabled: true, disabledReason: t('common:onlineOnly') };
  const updating: ButtonLoadingProps = update.isPending
    ? { loading: true, loadingReason: t('broken.toFree') }
    : {};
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
            icon={Unlink}
            {...offline}
            {...updating}
            onClick={() =>
              void update
                .mutateAsync({
                  id: habitId,
                  body: { calendar_series: null, month_days_confirmed: false },
                })
                .then(() => toast(t('broken.done')))
            }
          >
            {t('broken.toFree')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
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
