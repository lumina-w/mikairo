import { ListRow, Pagination, ProgressBar, Stack, Text } from '@mikairo/ui';
import { CalendarDays, Gauge, Plus, Repeat } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAreaName } from '@/features/categories/use-area-name';
import { progressOf, useMovementRow, useSavingsText } from '@/features/savings/savings-text';
import {
  type SavingsClock,
  type TodaySaving,
  useMovements,
  useSavings,
} from '@/features/savings/use-savings';
import { DetailDialog, DetailPanel } from '@/features/today/detail/detail-dialog';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import { useOnline } from '@/shared/hooks/use-online';
import { usePages } from '@/shared/hooks/use-pages';

/** Six a page, as every history in a dialog. */
const PAGE_SIZE = 6;

/**
 * The detail of a savings plan, of Today or of its objective (flow 24): how it goes, what its period asks for and its
 * movements. Taking money out, editing and deleting stay in the page of the plan.
 */
export function SavingDetailDialog({
  saving,
  clock,
  closedReason,
  onContribute,
  onClose,
}: {
  saving: Pick<
    TodaySaving,
    | 'area'
    | 'currency'
    | 'name'
    | 'objective'
    | 'objective_title'
    | 'plan'
    | 'saved'
    | 'state'
    | 'total'
  >;
  clock: SavingsClock;
  /** Why it takes no money: the day on screen is not today. */
  closedReason?: string | undefined;
  /** Opens the sheet that takes the money, once the detail is closed. Only Today takes it. */
  onContribute?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(['savings', 'today', 'common']);
  const areaName = useAreaName();
  const online = useOnline();
  const text = useSavingsText(saving.currency);
  const movementRow = useMovementRow(saving.currency);
  const plans = useSavings(saving.objective, clock, online);
  const movements = useMovements(saving.plan, online);
  const plan = plans.data?.plans.find(({ id }) => id === saving.plan);
  const area = areaName(saving.area);
  const figure = t('figure', { saved: text.money(saving.saved), total: text.money(saving.total) });
  const { shown, pagination } = usePages(movements.data ?? [], PAGE_SIZE, t('movements.pages'));
  return (
    <DetailDialog
      title={saving.name}
      path={[
        { label: t('common:nav.vision'), to: '/vision' },
        ...(area ? [{ label: area, to: visionAreaPath(saving.area) }] : []),
        { label: saving.objective_title, to: `/vision/objectives/${saving.objective}` },
      ]}
      detailTo={`/vision/objectives/${saving.objective}/savings/${saving.plan}`}
      action={
        onContribute && {
          label: t('contribute'),
          icon: Plus,
          disabledReason: closedReason,
          onSelect: onContribute,
        }
      }
      onClose={onClose}
      tabs={[
        {
          value: 'plan',
          label: t('facts.title'),
          panel: (
            <Stack gap={3}>
              <ProgressBar
                label={t('page.saved')}
                value={progressOf(saving)}
                max={100}
                tone={saving.state === 'complete' ? 'success' : 'action'}
                valueText={figure}
              />
              <DetailPanel
                loading={!plans.data && !plans.error && online}
                error={plans.error}
                onRetry={() => void plans.refetch()}
              >
                {plan ? (
                  <Stack gap={1}>
                    {text.contribution(plan) ? <Text>{text.contribution(plan)}</Text> : null}
                    <ListRow icon={Gauge} title={t('facts.state')} value={text.stateLabel(plan)} />
                    <ListRow
                      icon={Repeat}
                      title={t('facts.frequency')}
                      value={text.schedule(plan)}
                    />
                    <ListRow
                      icon={CalendarDays}
                      title={t('facts.deadline')}
                      value={text.longDay(plan.deadline)}
                    />
                  </Stack>
                ) : null}
              </DetailPanel>
            </Stack>
          ),
        },
        {
          value: 'movements',
          label: t('movements.title'),
          panel: (
            <DetailPanel
              loading={!movements.data && !movements.error}
              error={movements.error}
              onRetry={() => void movements.refetch()}
            >
              {shown.length > 0 ? (
                <Stack as="ul" gap={1} aria-label={t('movements.title')}>
                  {shown.map((row, index) => (
                    <ListRow
                      key={row.id}
                      as="li"
                      divider={index > 0}
                      {...movementRow(row, movements.waiting.has(row.id))}
                    />
                  ))}
                </Stack>
              ) : movements.data ? (
                <Text tone="muted">{t('movements.none')}</Text>
              ) : null}
              <Pagination {...pagination} />
            </DetailPanel>
          ),
        },
      ]}
    />
  );
}
