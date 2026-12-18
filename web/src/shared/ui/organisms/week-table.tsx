import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatLocalDate, isoWeekday } from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';
import { dayCompletion, weekCompletion, type Week } from '@/shared/lib/week-completion';
import { DayStatusMark } from '@/shared/ui/atoms/day-status';
import { dayStatusStyle } from '@/shared/ui/atoms/day-status-style';

export function WeekTable({ data, locale }: { data: Week; locale: string }) {
  const { t } = useTranslation(['week', 'common']);
  const long = t('common:weekdays.long', { returnObjects: true }) as string[];
  const short = t('common:weekdays.short', { returnObjects: true }) as string[];
  const build = data.habits.filter((item) => item.habit.kind === 'positive');
  const quit = data.habits.filter((item) => item.habit.kind === 'negative');
  const total = weekCompletion(data);
  const row = (item: Week['habits'][number]) => (
    <tr key={item.habit.id} className="border-t border-border">
      <th scope="row" className="max-w-0 truncate py-2 pr-2 text-left text-sm font-medium text-ink">
        <Link to={`/habits/${item.habit.id}`} className="text-ink hover:underline">
          {item.habit.title}
        </Link>
      </th>
      {item.cells.map((cell) => (
        <td key={cell.date} className="py-1 text-center">
          <span className="sr-only">
            {t('cellAria', {
              habit: item.habit.title,
              day: long[isoWeekday(cell.date) - 1],
              date: formatLocalDate(cell.date, locale, { day: 'numeric' }),
              status: t(`common:${dayStatusStyle[cell.status].labelKey}`),
            })}
          </span>
          <span className="inline-flex lg:hidden">
            <DayStatusMark status={cell.status} size="sm" />
          </span>
          <span className="hidden lg:inline-flex">
            <DayStatusMark status={cell.status} />
          </span>
        </td>
      ))}
      <td className="py-2 pl-2 text-right text-xs font-semibold text-ink-2 tabular-nums">
        {item.counters.met_days}/{item.counters.due_days}
      </td>
    </tr>
  );

  return (
    <>
      <div className="relative overflow-x-auto rounded-card border border-border bg-surface px-3 py-2 md:px-4">
        <table className="w-full min-w-[22rem] table-fixed border-collapse">
          <caption className="sr-only">{t('tableLabel')}</caption>
          <colgroup>
            <col className="w-23 md:w-50 lg:w-60" />
            {data.days.map((day) => (
              <col key={day} />
            ))}
            <col className="w-11 lg:w-18" />
          </colgroup>
          <thead>
            <tr className="text-xs text-ink-2">
              <th scope="col" className="py-2 text-left font-medium">
                <span className="sr-only">{t('common:nav.today')}</span>
              </th>
              {data.days.map((day) => (
                <th key={day} scope="col" className="py-2 text-center font-semibold">
                  <abbr title={long[isoWeekday(day) - 1]} className="no-underline">
                    {short[isoWeekday(day) - 1]}
                  </abbr>
                  <span className="block font-normal tabular-nums">
                    {formatLocalDate(day, locale, { day: 'numeric' })}
                  </span>
                </th>
              ))}
              <th scope="col" className="py-2 text-right font-medium">
                <span className="sr-only">{t('legend.min')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {build.map(row)}
            {quit.length > 0 ? (
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={9}
                  className="pt-4 pb-1 text-left text-xs font-semibold tracking-wide text-ink-2 uppercase"
                >
                  {t('quitSection')}
                </th>
              </tr>
            ) : null}
            {quit.map(row)}
          </tbody>
          <tfoot>
            <tr className="border-t border-border text-xs text-ink-2">
              <th scope="row" className="py-2 text-left font-semibold">
                {t('total')} {total == null ? '' : formatPercent(total, locale)}
              </th>
              {data.days.map((day, index) => {
                const value = dayCompletion(data, index);
                return (
                  <td key={day} className="py-2 text-center tabular-nums">
                    {value == null ? '' : formatPercent(value, locale)}
                  </td>
                );
              })}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <ul
        className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-2"
        aria-label={t('tableLabel')}
      >
        {(['minimum', 'failed', 'protected', 'pending', 'empty'] as const).map((status) => (
          <li key={status} className="inline-flex items-center gap-1.5">
            <DayStatusMark status={status} size="sm" />
            {t(`common:${dayStatusStyle[status].labelKey}`)}
          </li>
        ))}
      </ul>
    </>
  );
}
