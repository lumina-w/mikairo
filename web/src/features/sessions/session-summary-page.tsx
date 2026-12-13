import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useToday } from '@/features/today/use-today';
import { formatNumber, splitMinutes, unitSymbolKey } from '@/shared/lib/format';
import { db } from '@/shared/offline/db';
import { SessionSummary } from '@/shared/ui/templates/session-summary';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';

/** Session summary (1i): focus minutes, cycles and the habit progress against its minimum and goal. */
export function SessionSummaryPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const navigate = useNavigate();
  const session = useLiveQuery(() => db.focus_sessions.get(id), [id]);
  const today = useToday();
  if (session === undefined) return <PageSkeleton />;
  const minutes = Math.round(session.focused_seconds / 60);
  const item = today.data?.habits.find((h) => h.habit.id === session.habit);
  const title = item?.habit.title ?? '';
  const unitKey = item ? unitSymbolKey[item.habit.unit] : null;
  const unit = unitKey ? t(`common:units.${unitKey}`) : '';
  const value = item?.period.total_value ?? 0;
  const minimum = item?.period.minimum ?? 0;
  const metMinimum = minimum > 0 && value >= minimum;
  const remaining = Math.max(0, minimum - value);
  const { hours, minutes: rest } = splitMinutes(
    item?.habit.unit === 'hours' ? remaining * 60 : remaining,
  );
  const remainingLabel = hours ? `${hours} h ${rest} min` : `${rest} min`;
  return (
    <Page title={t('summary.title')}>
      <SessionSummary
        message={
          metMinimum
            ? t('summary.minMet', { habit: title })
            : t('summary.progress', { habit: title, time: remainingLabel })
        }
        focusLabel={t('summary.focusMinutes')}
        focusValue={formatNumber(minutes, i18n.language)}
        cycleLabel={t('run.cycle', {
          cycle: session.cycles_completed,
          total: session.config.cycles,
        })}
        cycleValue={`${session.cycles_completed}/${session.config.cycles}`}
        progress={
          item
            ? {
                value,
                min: minimum,
                goal: item.period.target ?? minimum,
                label: title,
                valueText: `${formatNumber(value, i18n.language)} ${unit}`,
              }
            : undefined
        }
        todayLabel={t('summary.backToToday')}
        anotherLabel={t('summary.another')}
        onToday={() => void navigate('/today')}
        onAnother={() => void navigate('/sessions')}
      />
    </Page>
  );
}
