import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useArchiveHabit, useUpdateHabit } from '@/features/habits/use-habits';
import { useOnline } from '@/shared/hooks/use-online';
import { BrokenLinkCard } from '@/shared/ui/organisms/broken-link-card';
import { toast } from '@/shared/ui/organisms/toast-store';

/**
 * Broken calendar link (R14): the series of a linked habit no longer exists.
 * Offers relinking, converting to a free habit or archiving. Built from the
 * Banner pattern and Button atoms (state not drawn in the handoff).
 */
export function BrokenLinkNotice({ habitId, habitTitle }: { habitId: string; habitTitle: string }) {
  const { t } = useTranslation('settings');
  const navigate = useNavigate();
  const online = useOnline();
  const update = useUpdateHabit();
  const archive = useArchiveHabit();
  return (
    <BrokenLinkCard
      id={`broken-${habitId}`}
      title={t('broken.title', { habit: habitTitle })}
      body={t('broken.body')}
      relinkLabel={t('broken.relink')}
      freeLabel={t('broken.toFree')}
      archiveLabel={t('broken.archive')}
      disabled={!online}
      updating={update.isPending}
      archiving={archive.isPending}
      onRelink={() => void navigate(`/habits/${habitId}/edit`)}
      onFree={() =>
        void update
          .mutateAsync({
            id: habitId,
            body: { calendar_series: null, month_days_confirmed: false },
          })
          .then(() => toast.success(t('broken.done')))
      }
      onArchive={() => void archive.mutateAsync({ id: habitId, archive: true })}
    />
  );
}
