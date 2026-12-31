import {
  Banner,
  Button,
  ConfirmDialog,
  HabitCardSkeleton,
  IconButton,
  ListRow,
  Menu,
  PageTemplate,
  ProgressBar,
  SkeletonRegion,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { isOpen } from '@/features/vision/objective-status';
import { Ellipsis, Minus, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { MovementSheet } from '@/features/savings/movement-sheet';
import { contributionTo, type MovementTarget } from '@/features/savings/movement-target';
import { PlanDialog } from '@/features/savings/plan-dialog';
import { PlanMovements } from '@/features/savings/plan-movements';
import { progressOf, useSavingsText } from '@/features/savings/savings-text';
import { type SavingsClock, useDeletePlan, useSavings } from '@/features/savings/use-savings';
import { useObjective } from '@/features/vision/use-vision';
import { VisionTrail } from '@/features/vision/vision-trail';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn, weekRuleOf } from '@/shared/lib/dates';

/**
 * `/vision/objectives/:id/savings/:planId` (flow 24): how a savings plan goes, its facts, its
 * movements and what can be done with it. Recording a movement works offline; the rest needs a
 * connection.
 */
export function SavingsPlanPage() {
  const { t } = useTranslation(['savings', 'common']);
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
      value: text.schedule(plan),
    },
    { title: t('facts.starting'), value: text.money(plan.starting_amount) },
  ];

  return (
    <PageTemplate
      title={plan.name}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: plan.name })}
      wrapActions
      actions={
        editable ? (
          <>
            <Menu
              label={t('page.more')}
              items={[
                {
                  value: 'delete',
                  label: t('page.delete'),
                  icon: Trash2,
                  tone: 'danger',
                  ...offline,
                  onSelect: () => setAsking('delete'),
                },
              ]}
              trigger={
                <IconButton
                  type="button"
                  variant="secondary"
                  icon={Ellipsis}
                  aria-label={t('page.more')}
                />
              }
            />
            <Button type="button" icon={Pencil} {...offline} onClick={() => setAsking('edit')}>
              {t('edit')}
            </Button>
          </>
        ) : undefined
      }
      breadcrumb={
        <VisionTrail
          year={data.year}
          steps={[
            { label: data.title, to: `/vision/objectives/${id}` },
            { label: plan.name, to: `${back}/savings/${planId}` },
          ]}
        />
      }
    >
      <Stack gap={6}>
        {!online ? (
          <Banner tone="info" title={t('offline')} dismissLabel={t('dismiss')} action={null}>
            {t('offlineBody')}
          </Banner>
        ) : null}
        <Stack gap={6} columns={2}>
          <Stack as="section" gap={3} aria-labelledby="savings-saved">
            <Text as="h2" id="savings-saved" variant="heading3">
              {t('page.saved')}
            </Text>
            <Text variant="heading1">{text.figure(plan)}</Text>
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
              <Stack direction="horizontal" gap={2} wrap justify="end">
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
                <Button
                  type="button"
                  icon={Plus}
                  onClick={() => setTarget(contributionTo(plan, data))}
                >
                  {t('contribute')}
                </Button>
              </Stack>
            ) : null}
          </Stack>
          <Stack as="section" gap={3} aria-labelledby="savings-facts">
            <Text as="h2" id="savings-facts" variant="heading3">
              {t('facts.title')}
            </Text>
            <Stack as="ul" gap={1} aria-label={t('facts.title')}>
              {facts.map((fact) => (
                <ListRow key={fact.title} as="li" divider {...fact} />
              ))}
            </Stack>
          </Stack>
        </Stack>
        <Stack as="section" gap={4} aria-labelledby="savings-movements">
          <Text as="h2" id="savings-movements" variant="heading3">
            {t('movements.title')}
          </Text>
          <PlanMovements
            plan={plan.id}
            currency={currency}
            clock={clock}
            editable={editable}
            online={online}
          />
        </Stack>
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
