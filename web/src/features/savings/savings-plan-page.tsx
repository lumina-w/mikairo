import {
  Banner,
  Button,
  ConfirmDialog,
  HabitCardSkeleton,
  ListRow,
  ListSection,
  PageTemplate,
  ProgressBar,
  ReadingRow,
  SkeletonRegion,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { isOpen } from '@/features/vision/objective-status';
import { Minus, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { MovementSheet } from '@/features/savings/movement-sheet';
import { contributionTo, type MovementTarget } from '@/features/savings/movement-target';
import { PlanDialog } from '@/features/savings/plan-dialog';
import type { SavingsMovement } from '@/features/savings/savings-movements';
import {
  moneyScale,
  progressOf,
  useSavingsText,
  weekdayName,
} from '@/features/savings/savings-text';
import {
  type SavingsClock,
  useDeletePlan,
  useMovementActions,
  useMovements,
  useSavings,
} from '@/features/savings/use-savings';
import type { Currency } from '@/features/savings/savings-math';
import { useObjective } from '@/features/vision/use-vision';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, todayIn, weekRuleOf } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

/** The movements of a plan by month, newest first (flow 24, "Plan page"). */
function Movements({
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
  const { data, waiting } = useMovements(plan, online);
  const { remove } = useMovementActions(clock);
  if (!data) return null;
  if (data.length === 0) return <Text tone="muted">{t('movements.none')}</Text>;
  const months = new Map<string, SavingsMovement[]>();
  for (const row of data) {
    const month = row.local_date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), row]);
  }
  const erase = (row: SavingsMovement) =>
    remove.mutate(row, {
      onSuccess: () => toast(t('movements.deleted')),
      onError: (error) => toast(explain(error)),
    });
  return [...months].map(([month, rows]) => {
    const name = capitalizeFirst(
      formatLocalDate(`${month}-01`, locale, { month: 'long', year: 'numeric' }),
      locale,
    );
    return (
      <Stack key={month} gap={1}>
        <Text as="h3" variant="label" tone="muted">
          {name}
        </Text>
        <Stack as="ul" gap={1} aria-label={name}>
          {rows.map((row, index) => {
            const note = [
              row.amount < 0 ? t('movements.taken') : '',
              row.note ?? '',
              waiting.has(row.id) ? t('movements.waiting') : '',
            ]
              .filter(Boolean)
              .join(' · ');
            const common = {
              as: 'li' as const,
              divider: index > 0,
              date: row.local_date,
              locale,
              value: row.amount / moneyScale(currency),
              numberFormat: {
                style: 'currency',
                currency: currency.toUpperCase(),
                maximumFractionDigits: moneyScale(currency) > 1 ? 2 : 0,
              } as const,
              ...(note ? { note } : {}),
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
  });
}

/**
 * `/vision/objectives/:id/savings/:planId` (flow 24): how a savings plan goes, its movements
 * and what can be done with it. Recording a contribution works offline; the rest needs a connection.
 */
export function SavingsPlanPage() {
  const { t, i18n } = useTranslation(['savings', 'common']);
  const { id = '', planId = '' } = useParams();
  const navigate = useNavigate();
  const me = useMe();
  const online = useOnline();
  const clock: SavingsClock = {
    today: todayIn(me.data?.timezone ?? 'UTC'),
    weekRule: weekRuleOf(me.data),
  };
  const objective = useObjective(id, clock.today, online);
  const savings = useSavings(id, clock, online, Boolean(me.data));
  const remove = useDeletePlan();
  const [target, setTarget] = useState<MovementTarget>();
  const [asking, setAsking] = useState<'delete' | 'edit'>();
  const currency = objective.data?.currency ?? 'cop';
  const text = useSavingsText(currency);
  const plan = savings.data?.plans.find((item) => item.id === planId);
  const back = `/vision/objectives/${id}`;

  if (!me.data || !objective.data || !savings.data || !plan) {
    const error = objective.error ?? savings.error;
    const missing = Boolean(savings.data) && !plan;
    return (
      <PageTemplate title={t('title')}>
        {error || missing ? (
          <Banner
            tone="error"
            title={t('failed')}
            dismissLabel={t('dismiss')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void Promise.all([objective.refetch(), savings.refetch()])}
              >
                {t('retry')}
              </Button>
            }
          >
            {error ? describeError(error) : t('missing')}
          </Banner>
        ) : (
          <SkeletonRegion label={t('loading')}>
            <HabitCardSkeleton />
          </SkeletonRegion>
        )}
      </PageTemplate>
    );
  }

  const data = objective.data;
  const editable = isOpen(data.status) && clock.today <= data.deadline;
  const running = editable && plan.state !== 'not_started';
  const offline = blockedBy(online ? undefined : t('offlineReason'));
  const complete = plan.state === 'complete';
  const facts = [
    { title: t('facts.state'), value: text.stateLabel(plan) },
    ...(plan.projected_on
      ? [{ title: t('facts.projection'), value: text.longDay(plan.projected_on) }]
      : []),
    { title: t('facts.deadline'), value: text.longDay(plan.deadline) },
    {
      title: t('facts.frequency'),
      value:
        plan.frequency === 'monthly'
          ? t('facts.monthly', { day: plan.day })
          : t(`facts.${plan.frequency}`, { day: weekdayName(plan.day, i18n.language) }),
    },
    { title: t('facts.starting'), value: text.money(plan.starting_amount) },
  ];

  return (
    <PageTemplate
      title={plan.name}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: plan.name })}
      description={data.title}
      wrapActions
      actions={
        <Stack direction="horizontal" gap={2} wrap>
          <Button type="button" variant="ghost" onClick={() => void navigate(back)}>
            {t('page.back')}
          </Button>
          {editable ? (
            <Button
              type="button"
              variant="secondary"
              icon={Pencil}
              {...offline}
              onClick={() => setAsking('edit')}
            >
              {t('edit')}
            </Button>
          ) : null}
        </Stack>
      }
    >
      <Stack gap={6}>
        {!online ? (
          <Banner tone="info" title={t('offline')} dismissLabel={t('dismiss')} action={null}>
            {t('offlineBody')}
          </Banner>
        ) : null}
        <Stack gap={3}>
          <Text variant="heading2">{text.figure(plan)}</Text>
          <ProgressBar
            label={t('page.saved')}
            value={progressOf(plan)}
            max={100}
            tone={complete ? 'success' : 'action'}
            valueText={text.figure(plan)}
          />
          {text.contribution(plan) ? <Text>{text.contribution(plan)}</Text> : null}
          {complete && editable ? <Text tone="muted">{t('page.complete')}</Text> : null}
          {running ? (
            <Stack direction="horizontal" gap={2} wrap>
              <Button
                type="button"
                icon={Plus}
                onClick={() => setTarget(contributionTo(plan, data))}
              >
                {t('contribute')}
              </Button>
              {plan.saved > 0 ? (
                <Button
                  type="button"
                  variant="secondary"
                  icon={Minus}
                  onClick={() =>
                    setTarget({
                      ...contributionTo(plan, data),
                      suggested: 0,
                      available: plan.saved,
                    })
                  }
                >
                  {t('takeOut')}
                </Button>
              ) : null}
            </Stack>
          ) : null}
        </Stack>
        <Stack as="section" gap={3} aria-labelledby="savings-movements">
          <Text as="h2" id="savings-movements" variant="heading3">
            {t('movements.title')}
          </Text>
          <Movements
            plan={plan.id}
            currency={currency}
            clock={clock}
            editable={editable}
            online={online}
          />
        </Stack>
        <ListSection title={t('facts.title')}>
          {facts.map((fact) => (
            <ListRow key={fact.title} as="li" divider {...fact} />
          ))}
        </ListSection>
        {editable ? (
          <Stack direction="horizontal">
            <Button
              type="button"
              variant="dangerGhost"
              {...offline}
              onClick={() => setAsking('delete')}
            >
              {t('page.delete')}
            </Button>
          </Stack>
        ) : null}
      </Stack>
      {target ? (
        <MovementSheet target={target} clock={clock} onClose={() => setTarget(undefined)} />
      ) : null}
      {asking === 'edit' ? (
        <PlanDialog
          objective={data}
          list={savings.data}
          plan={plan}
          today={clock.today}
          onClose={() => setAsking(undefined)}
        />
      ) : null}
      <ConfirmDialog
        open={asking === 'delete'}
        tone="destructive"
        icon={Trash2}
        title={t('page.deleteTitle')}
        closeLabel={t('dismiss')}
        cancelLabel={t('cancel')}
        confirmLabel={t('page.delete')}
        confirmIcon={Trash2}
        loading={remove.isPending}
        loadingReason={t('deleting')}
        onCancel={() => setAsking(undefined)}
        onConfirm={() =>
          remove.mutate(plan.id, {
            onSuccess: () => {
              toast(t('page.deleted'));
              void navigate(back, { replace: true });
            },
            onError: (error) => {
              setAsking(undefined);
              toast(text.explain(error));
            },
          })
        }
      >
        {t('page.deleteBody')}
      </ConfirmDialog>
    </PageTemplate>
  );
}
