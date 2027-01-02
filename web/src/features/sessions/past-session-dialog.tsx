import { ListRow, Skeleton, SkeletonRegion, Stack } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useSessionSummary } from '@/features/sessions/use-session-summary';
import { DetailDialog } from '@/features/today/detail/detail-dialog';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant } from '@/shared/lib/dates';

type FocusSession = components['schemas']['FocusSession'];

/**
 * A closed session (flow 16): when it was, its time, its cycles, its plan, its note and what was
 * left pending. Its note is written in the full summary, which its link opens.
 */
export function PastSessionDialog({
  session,
  habitTitle,
  timeZone,
  onClose,
}: {
  session: FocusSession;
  habitTitle: string;
  timeZone: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation('sessions');
  const summary = useSessionSummary(session.id);
  return (
    <DetailDialog
      title={habitTitle}
      path={[]}
      detailTo={`/sessions/${session.id}/summary`}
      detailLabel={t('past.openSummary')}
      onClose={onClose}
      tabs={[
        {
          value: 'session',
          label: t('dialog.names.summary'),
          panel: summary ? (
            <Stack gap={3}>
              <ListRow
                title={t('past.started')}
                value={formatInstant(session.started_at, timeZone, i18n.language, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              />
              {summary.figures}
            </Stack>
          ) : (
            <SkeletonRegion label={t('dialog.loading')}>
              <Skeleton />
            </SkeletonRegion>
          ),
        },
        {
          value: 'pending',
          label: t('summary.pending'),
          panel: summary?.pending,
          empty: !summary?.pending,
        },
      ]}
    />
  );
}
