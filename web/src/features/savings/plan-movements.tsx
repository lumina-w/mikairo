import { IconButton, ListRow, Pagination, SelectField, Stack, Text, toast } from '@mikairo/ui';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import type { Currency } from '@/features/savings/savings-math';
import type { SavingsMovement } from '@/features/savings/savings-movements';
import { useMovementRow, useSavingsText } from '@/features/savings/savings-text';
import {
  type SavingsClock,
  useMovementActions,
  useMovements,
} from '@/features/savings/use-savings';
import { usePages } from '@/shared/hooks/use-pages';

const PAGE_SIZE = 10;
const KINDS = ['all', 'in', 'out'] as const;
type Kind = (typeof KINDS)[number];

const isTaken = (row: SavingsMovement) => row.amount < 0;

/**
 * The movements of a plan, newest first and ten a page (flow 24, "Plan page"). The API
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
  const { t } = useTranslation('savings');
  const { explain, longDay } = useSavingsText(currency);
  const movementRow = useMovementRow(currency);
  const { data, waiting } = useMovements(plan, online);
  const { remove } = useMovementActions(clock);
  const [kind, setKind] = useState<Kind>('all');
  const taken = data?.some(isTaken) ?? false;
  const both = taken && (data?.some((row) => !isTaken(row)) ?? false);
  // Deleting the last one of a kind leaves nothing to choose.
  const chosen = both ? kind : 'all';
  const rows = (data ?? []).filter(
    (row) => chosen === 'all' || isTaken(row) === (chosen === 'out'),
  );
  const { shown, pagination, goTo } = usePages(rows, PAGE_SIZE, t('movements.pages'));
  if (!data) return null;
  if (data.length === 0) return <Text tone="muted">{t('movements.none')}</Text>;

  const erase = (row: SavingsMovement) =>
    remove.mutate(row, {
      onSuccess: () => toast(t('movements.deleted')),
      onError: (error) => toast(explain(error)),
    });
  return (
    <>
      {both ? (
        <SelectField
          label={t('movements.filter.label')}
          placeholder={t('movements.filter.all')}
          labels={{ empty: t('movements.filter.empty') }}
          options={KINDS.map((value) => ({ value, label: t(`movements.filter.${value}`) }))}
          value={chosen}
          onValueChange={(value) => {
            setKind(KINDS.find((item) => item === value) ?? 'all');
            goTo(1);
          }}
        />
      ) : null}
      <Stack as="ul" gap={1} aria-label={t('movements.title')}>
        {shown.map((row, index) => {
          const { value, ...words } = movementRow(row, waiting.has(row.id));
          const common = { ...words, as: 'li' as const, divider: index > 0 };
          if (!editable) return <ListRow key={row.id} {...common} value={value} />;
          // One that never left this device can be removed without a connection.
          const blocked = online || waiting.has(row.id) ? undefined : t('offlineReason');
          return (
            <ListRow
              key={row.id}
              {...common}
              control="button"
              trailing={
                <Text as="span" variant="bodySm" tone="muted">
                  {value}
                </Text>
              }
              action={
                <IconButton
                  type="button"
                  variant="danger"
                  icon={Trash2}
                  aria-label={t('movements.delete', { date: longDay(row.local_date) })}
                  onClick={() => erase(row)}
                  {...(remove.isPending && remove.variables.id === row.id
                    ? { loading: true as const, loadingReason: t('deleting') }
                    : blockedBy(blocked))}
                />
              }
            />
          );
        })}
      </Stack>
      <Pagination {...pagination} />
    </>
  );
}
