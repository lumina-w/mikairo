import { Banner, Button, Skeleton, SkeletonRegion } from '@mikairo/ui';
import { Shield } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { type ProtectableDay, ProtectDayDialog } from '@/features/gamification/protect-day-dialog';
import { shopFailureText } from '@/features/gamification/shop-errors';
import { isFreezeOffer } from '@/features/gamification/use-gamification';
import { useWallet } from '@/features/gamification/use-wallet';
import { closedResults } from '@/features/habits/habit-detail/closed-results';
import { HabitLogs, HabitResults } from '@/features/habits/habit-detail/habit-history-lists';
import { useHabitHistory, useHabitLogs } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { useOnline } from '@/shared/hooks/use-online';
import { addDaysLocal, formatInstant } from '@/shared/lib/dates';

const HISTORY_DAYS = 90;
const LOG_DAYS = 30;

/**
 * The History tab of the habit detail (flow 07): closed results, then the latest logs. A failed
 * day a freeze can still protect offers "Protect with a freeze" while its window is open (flow 19).
 */
export function HabitHistory({ habit, today }: { habit: Habit; today: string }) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm', 'shop', 'common']);
  const locale = i18n.language;
  const online = useOnline();
  const me = useMe();
  const wallet = useWallet();
  const [now] = useState(() => Date.now());
  const [protecting, setProtecting] = useState<ProtectableDay | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const history = useHabitHistory(habit.id, addDaysLocal(today, -HISTORY_DAYS), today);
  const logs = useHabitLogs(habit.id, addDaysLocal(today, -LOG_DAYS), today);
  const results = closedResults(history.data ?? []);
  const protectReason = !online
    ? t('common:onlineOnly')
    : wallet.data?.available_freezes === 0
      ? t('shop:freeze.noneHeld')
      : undefined;
  const deadline = (iso: string) =>
    formatInstant(iso, me.data?.timezone ?? 'UTC', locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  const entries = (logs.data ?? []).filter((log) => !log.is_deleted);
  const loading = (
    <SkeletonRegion label={t('page.loading')}>
      <Skeleton />
    </SkeletonRegion>
  );

  return (
    <>
      {failure !== null ? (
        <Banner
          tone="error"
          title={t('shop:failure.protectTitle')}
          dismissLabel={t('page.dismiss')}
          onDismiss={() => setFailure(null)}
          action={null}
        >
          {shopFailureText(failure, t)}
        </Banner>
      ) : null}
      {history.isPending ? (
        loading
      ) : (
        <HabitResults
          habit={habit}
          results={results}
          extrasOf={(result) =>
            isFreezeOffer(result, now)
              ? {
                  note: t('shop:protectRow.note', {
                    deadline: deadline(result.freeze_deadline ?? ''),
                  }),
                  action: (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={Shield}
                      onClick={() => {
                        setFailure(null);
                        setProtecting({
                          habitId: habit.id,
                          habitTitle: habit.title,
                          periodStart: result.period_start,
                        });
                      }}
                      {...(protectReason
                        ? { disabled: true as const, disabledReason: protectReason }
                        : { disabled: false as const })}
                    >
                      {t('shop:protectRow.button')}
                    </Button>
                  ),
                }
              : {}
          }
        />
      )}
      {logs.isPending ? (
        loading
      ) : (
        <HabitLogs habit={habit} logs={entries} />
      )}
      <ProtectDayDialog
        day={protecting}
        onClose={() => setProtecting(null)}
        onError={(error) => setFailure(error)}
      />
    </>
  );
}
