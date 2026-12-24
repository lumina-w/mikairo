import {
  Banner,
  Button,
  ListRow,
  ListSection,
  LogRow,
  PeriodResultRow,
  type PeriodResultRowFreezeProps,
  Skeleton,
  SkeletonRegion,
} from '@mikairo/ui';
import { Shield } from 'lucide-react';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { type ProtectableDay, ProtectDayDialog } from '@/features/gamification/protect-day-dialog';
import { shopFailureText } from '@/features/gamification/shop-errors';
import { isFreezeOffer } from '@/features/gamification/use-gamification';
import { useWallet } from '@/features/gamification/use-wallet';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { useHabitHistory, useHabitLogs } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { useOnline } from '@/shared/hooks/use-online';
import { addDaysLocal, formatInstant, formatLocalDate } from '@/shared/lib/dates';

const HISTORY_DAYS = 90;
const LOG_DAYS = 30;
const shortDate = { day: 'numeric', month: 'short' } as const;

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
  const amount = (value: number, unit = habit.unit) =>
    amountText(value, unit, habit.currency, t, locale);
  const date = (value: string) => formatLocalDate(value, locale, shortDate);

  const results = (history.data ?? [])
    .filter((result) => result.is_primary)
    .sort((a, b) => b.period_start.localeCompare(a.period_start));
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
        <ListSection title={t('page.results')} headingLevel="h2">
          {results.length === 0 ? (
            <ListRow as="li" title={t('page.noResults')} />
          ) : (
            results.map((result, index) => {
              const freeze: PeriodResultRowFreezeProps = result.protected_by_freeze
                ? { protectedByFreeze: true, freezeLabel: t('page.freeze') }
                : {};
              return (
                <Fragment key={result.id}>
                  <PeriodResultRow
                    as="li"
                    divider={index < results.length - 1}
                    locale={locale}
                    period={
                      result.period_start === result.period_end
                        ? date(result.period_start)
                        : t('page.range', {
                            start: date(result.period_start),
                            end: date(result.period_end),
                          })
                    }
                    state={result.state}
                    stateLabel={t(`page.state.${result.state}`)}
                    total={amount(result.total_value)}
                    compliance={t('page.compliance', { value: Math.round(result.compliance_pct) })}
                    streak={{ count: result.streak_after, label: t('kpi.current') }}
                    {...freeze}
                  />
                  {isFreezeOffer(result, now) ? (
                    <ListRow
                      as="li"
                      divider
                      title={t('shop:protectRow.title')}
                      description={t('shop:protectRow.until', {
                        deadline: deadline(result.freeze_deadline ?? ''),
                      })}
                      control="button"
                      action={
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
                      }
                    />
                  ) : null}
                </Fragment>
              );
            })
          )}
        </ListSection>
      )}
      {logs.isPending ? (
        loading
      ) : (
        <ListSection title={t('history.title')} headingLevel="h2">
          {entries.length === 0 ? (
            <ListRow as="li" title={t('noHistory')} />
          ) : (
            entries.map((log, index) => (
              <LogRow
                key={log.id}
                as="li"
                divider={index < entries.length - 1}
                source={log.source}
                sourceLabel={t(`page.source.${log.source}`)}
                value={amount(log.value)}
                when={date(log.local_date)}
                {...(log.moment ? { moment: t(`habitForm:create.measure.${log.moment}`) } : {})}
                {...(log.note ? { note: log.note } : {})}
                {...(log.extra_value !== null && habit.extra_unit
                  ? { extra: amount(log.extra_value, habit.extra_unit) }
                  : {})}
              />
            ))
          )}
        </ListSection>
      )}
      <ProtectDayDialog
        day={protecting}
        onClose={() => setProtecting(null)}
        onError={(error) => setFailure(error)}
      />
    </>
  );
}
