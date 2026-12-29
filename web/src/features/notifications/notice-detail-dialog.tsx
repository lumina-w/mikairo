import { LimitProposalCard, SectionDialog } from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useUpdateHabit } from '@/features/habits/use-habits';
import { mark } from '@/features/notifications/notice-marks';
import { countOf, type NoticeWords, textOf } from '@/features/notifications/use-notice-words';
import { type AppNotification, noticePayload } from '@/features/notifications/use-notifications';
import type { components } from '@/shared/api/schema.gen';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';

/**
 * What one notice is about, over the list: what happened, its data and the button to its section
 * (flow 18, decision 9). `proposalFor` is the habit of a limit proposal still to answer.
 */
export function NoticeDetailDialog({
  notice,
  words,
  proposalFor,
  onClose,
}: {
  notice: AppNotification;
  words: NoticeWords;
  proposalFor: components['schemas']['Habit'] | undefined;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const online = useOnline();
  const update = useUpdateHabit();
  const payload = noticePayload(notice);
  const { action } = words;
  const answer = () => {
    void mark('notice', notice.id, online);
    onClose();
  };

  return (
    <SectionDialog
      open
      onClose={onClose}
      closeLabel={t('notices.close')}
      title={words.title}
      description={words.about}
      headingLevel="h2"
      facts={words.facts}
      {...(action
        ? {
            actions: [
              {
                variant: 'primary',
                icon: ArrowRight,
                label: action.label,
                onSelect: () => void navigate(action.to),
              },
            ],
          }
        : {})}
      details={
        proposalFor ? (
          <LimitProposalCard
            headingLevel="h3"
            locale={i18n.language}
            title={t('notices.proposal.title', { habit: proposalFor.title })}
            description={t('notices.proposal.description')}
            periodStart={textOf(payload.period_start) ?? ''}
            periodLabel={(date) => t('notices.proposal.period', { date })}
            currentLabel={t('notices.proposal.current')}
            currentLimit={countOf(payload.current_limit)}
            proposedLabel={t('notices.proposal.proposed')}
            proposedLimit={countOf(payload.proposed_limit)}
            acceptLabel={t('notices.proposal.accept')}
            {...(online ? {} : { acceptDisabledReason: t('common:onlineOnly') })}
            dismissLabel={t('notices.proposal.dismiss')}
            onDismiss={answer}
            onAccept={() =>
              update.mutate(
                {
                  id: proposalFor.id,
                  body: {
                    minimum: countOf(payload.proposed_limit),
                    month_days_confirmed: false,
                    updated_at: proposalFor.updated_at,
                  },
                },
                {
                  onSuccess: answer,
                  onError: () => openForm(`/habits/${proposalFor.id}/edit`),
                },
              )
            }
          />
        ) : undefined
      }
    />
  );
}
