import { IconButton, ListSection, LogRow, Menu, Pagination } from '@mikairo/ui';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { HabitLog, TodayHabit } from '@/features/today/use-today';
import { formatInstant } from '@/shared/lib/dates';
import { sumDecimal } from '@/shared/lib/format';

/** As the plan of a habit, so the sheet stays short. */
const PAGE_SIZE = 3;

/**
 * What a habit already has on the day, in its log sheet (flow 08): each log with its hour, the
 * latest first, to edit or delete, and their total in the title.
 */
export function TodayLogs({
  habit,
  logs,
  timeZone,
  onEdit,
  onDelete,
}: {
  habit: TodayHabit['habit'];
  logs: readonly HabitLog[];
  timeZone: string;
  onEdit: (log: HabitLog) => void;
  onDelete: (log: HabitLog) => void;
}) {
  const { t, i18n } = useTranslation(['today', 'goals', 'habitDetail', 'habitForm', 'onboarding']);
  const locale = i18n.language;
  const [page, setPage] = useState(1);
  if (logs.length === 0) return null;
  const amount = (value: number, unit = habit.unit) =>
    amountText(value, unit, habit.currency, t, locale);
  const rows = [...logs].sort((a, b) => b.client_created_at.localeCompare(a.client_created_at));
  const pageCount = Math.ceil(rows.length / PAGE_SIZE);
  // Deleting the only log of the last page leaves the one before.
  const shown = Math.min(page, pageCount);
  return (
    <>
      <ListSection
        title={t('sheet.logs.title', { total: amount(sumDecimal(logs.map(({ value }) => value))) })}
        headingLevel="h3"
      >
        {rows.slice((shown - 1) * PAGE_SIZE, shown * PAGE_SIZE).map((log, index) => {
          const when = formatInstant(log.client_created_at, timeZone, locale, {
            hour: 'numeric',
            minute: '2-digit',
          });
          const name = t('sheet.logs.actions', { when });
          return (
            <LogRow
              key={log.id}
              as="li"
              divider={index > 0}
              source={log.source}
              sourceLabel={t(`habitDetail:page.source.${log.source}`)}
              value={amount(log.value)}
              when={when}
              {...(log.moment ? { moment: t(`habitForm:create.measure.${log.moment}`) } : {})}
              {...(log.note ? { note: log.note } : {})}
              {...(log.extra_value !== null && habit.extra_unit
                ? { extra: amount(log.extra_value, habit.extra_unit) }
                : {})}
              action={
                <Menu
                  label={name}
                  align="end"
                  trigger={
                    <IconButton type="button" variant="ghost" icon={Ellipsis} aria-label={name} />
                  }
                  items={[
                    {
                      value: 'edit',
                      label: t('sheet.logs.edit'),
                      icon: Pencil,
                      onSelect: () => onEdit(log),
                    },
                    {
                      value: 'delete',
                      label: t('sheet.logs.delete'),
                      icon: Trash2,
                      tone: 'danger',
                      onSelect: () => onDelete(log),
                    },
                  ]}
                />
              }
            />
          );
        })}
      </ListSection>
      <Pagination
        label={t('sheet.logs.pages')}
        page={shown}
        pageCount={pageCount}
        onPageChange={setPage}
        pageLabel={(number) => t('goals:detail.backlog.pages.page', { page: number })}
        previousLabel={t('goals:detail.backlog.pages.previous')}
        nextLabel={t('goals:detail.backlog.pages.next')}
        firstPageReason={t('goals:detail.backlog.pages.first')}
        lastPageReason={t('goals:detail.backlog.pages.last')}
        status={t('goals:detail.backlog.pages.status', { page: shown, pages: pageCount })}
      />
    </>
  );
}
