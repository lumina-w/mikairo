import { Pagination, ReadingRow, Stack, Text, toast } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Currency } from '@/features/savings/savings-math';
import type { SavingsMovement } from '@/features/savings/savings-movements';
import { useMovementRow, useSavingsText } from '@/features/savings/savings-text';
import {
  type SavingsClock,
  useMovementActions,
  useMovements,
} from '@/features/savings/use-savings';
import { formatLocalDate } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

const PAGE_SIZE = 10;

/**
 * The movements of a plan by month, newest first and ten a page (flow 24, "Plan page"). The API
 * answers the whole list, so its pages work offline too, with the movements still waiting to sync.
 */
export function PlanMovements({
  plan,
  currency,
  clock,
  editable,
  online,
}: {
  plan: string;
  currency: Currency;
  clock: SavingsClock;
  editable: boolean;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('savings');
  const locale = i18n.language;
  const { explain } = useSavingsText(currency);
  const movementRow = useMovementRow(currency);
  const { data, waiting } = useMovements(plan, online);
  const { remove } = useMovementActions(clock);
  const [page, setPage] = useState(1);
  if (!data) return null;
  const pageCount = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  // The last page can empty when a movement is deleted, here or on another device.
  if (page > pageCount) setPage(pageCount);
  if (data.length === 0) return <Text tone="muted">{t('movements.none')}</Text>;

  const months = new Map<string, SavingsMovement[]>();
  for (const row of data.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)) {
    const month = row.local_date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), row]);
  }
  const erase = (row: SavingsMovement) =>
    remove.mutate(row, {
      onSuccess: () => toast(t('movements.deleted')),
      onError: (error) => toast(explain(error)),
    });
  return (
    <>
      {[...months].map(([month, rows]) => {
        const name = capitalizeFirst(
          formatLocalDate(`${month}-01`, locale, { month: 'long', year: 'numeric' }),
          locale,
        );
        return (
          <Stack key={month} gap={1}>
            <Text as="h3" variant="label" tone="muted">
              {name}
            </Text>
            <Stack as="ul" gap={4} columns={2} aria-label={name}>
              {rows.map((row, index) => {
                const common = {
                  ...movementRow(row, { index, waiting: waiting.has(row.id) }),
                  // A line over every row but the first would be uneven across two columns.
                  divider: false,
                };
                // One that never left this device can be removed without a connection.
                const blocked = online || waiting.has(row.id) ? undefined : t('offlineReason');
                return editable ? (
                  <ReadingRow
                    key={row.id}
                    {...common}
                    deleteLabel={(date) => t('movements.delete', { date })}
                    onDelete={() => erase(row)}
                    {...(remove.isPending && remove.variables.id === row.id
                      ? { deleting: true as const, deletingReason: t('deleting') }
                      : blocked
                        ? { deleteDisabled: true as const, deleteDisabledReason: blocked }
                        : { deleting: false as const })}
                  />
                ) : (
                  <ReadingRow key={row.id} {...common} />
                );
              })}
            </Stack>
          </Stack>
        );
      })}
      <Pagination
        label={t('movements.pages.name')}
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        pageLabel={(number) => t('movements.pages.page', { page: number })}
        previousLabel={t('movements.pages.previous')}
        nextLabel={t('movements.pages.next')}
        firstPageReason={t('movements.pages.first')}
        lastPageReason={t('movements.pages.last')}
        status={t('movements.pages.status', { page, pages: pageCount })}
      />
    </>
  );
}
