import {
  Banner,
  Button,
  ConfirmDialog,
  HabitCardSkeleton,
  SavingsPlanCard,
  SkeletonRegion,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { CircleCheck, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { MovementSheet } from '@/features/savings/movement-sheet';
import { contributionTo, type MovementTarget } from '@/features/savings/movement-target';
import { MAX_PLANS } from '@/features/savings/plan-draft';
import { PlanDialog } from '@/features/savings/plan-dialog';
import { progressOf, useSavingsText } from '@/features/savings/savings-text';
import {
  type SavingsClock,
  type SavingsPlanList,
  useFillCheckpoints,
} from '@/features/savings/use-savings';
import type { Objective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { isOpen } from '@/features/vision/objective-status';

/**
 * The savings plans of an objective measured in money, which give it its value (flow 24). Without
 * one it only offers to create it.
 */
export function ObjectiveSavings({
  objective,
  list,
  failed,
  clock,
  online,
}: {
  objective: Objective;
  list: SavingsPlanList | undefined;
  failed: boolean;
  clock: SavingsClock;
  online: boolean;
}) {
  const { t } = useTranslation('savings');
  const text = useSavingsText(objective.currency ?? 'cop');
  const { checkpointName } = useVisionText();
  const fill = useFillCheckpoints();
  const [creating, setCreating] = useState(false);
  const [filling, setFilling] = useState(false);
  const [target, setTarget] = useState<MovementTarget>();
  const { today } = clock;
  const active = isOpen(objective.status) && today <= objective.deadline;
  const offline = online ? undefined : t('offlineReason');
  const plans = list?.plans ?? [];
  const waiting = (list?.checkpoints ?? []).filter(
    (row) => row.expected_value !== row.proposed_value,
  );
  const add = (
    <Button
      type="button"
      variant="secondary"
      icon={Plus}
      {...blockedBy(offline ?? (plans.length >= MAX_PLANS ? t('limit') : undefined))}
      onClick={() => setCreating(true)}
    >
      {t(objective.savings_plans > 0 ? 'another' : 'create')}
    </Button>
  );
  const dialog = creating ? (
    <PlanDialog
      objective={objective}
      list={list}
      today={today}
      onClose={() => setCreating(false)}
    />
  ) : null;

  const plansOf = (
    <Stack as="section" gap={3} aria-labelledby="objective-savings">
      <Text as="h3" id="objective-savings" variant="title">
        {t('title')}
      </Text>
      {!list ? (
        failed ? (
          <Banner tone="error" title={t('failed')} dismissLabel={t('dismiss')} action={null}>
            {t('failedBody')}
          </Banner>
        ) : (
          <SkeletonRegion label={t('loading')}>
            <HabitCardSkeleton />
          </SkeletonRegion>
        )
      ) : (
        <Stack as="ul" gap={3} aria-label={t('title')}>
          {plans.map((plan) => {
            const asks = text.contribution(plan);
            const note = text.projection(plan);
            return (
              <SavingsPlanCard
                key={plan.id}
                as="li"
                headingLevel={3}
                name={plan.name}
                link={<Link to={`/vision/objectives/${objective.id}/savings/${plan.id}`} />}
                figure={text.figure(plan)}
                progress={progressOf(plan)}
                state={plan.state}
                stateLabel={text.stateLabel(plan)}
                {...(asks ? { contribution: asks } : {})}
                {...(note ? { note } : {})}
                {...(active && plan.state !== 'not_started' && plan.state !== 'complete'
                  ? {
                      action: (
                        <Button
                          type="button"
                          size="sm"
                          icon={Plus}
                          aria-label={t('contributeTo', { name: plan.name })}
                          onClick={() => setTarget(contributionTo(plan, objective))}
                        >
                          {t('contribute')}
                        </Button>
                      ),
                    }
                  : {})}
              />
            );
          })}
        </Stack>
      )}
      {active ? (
        <Stack direction="horizontal" gap={2} wrap>
          {add}
          {waiting.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              {...blockedBy(offline)}
              onClick={() => setFilling(true)}
            >
              {t('checkpoints.update')}
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  );
  const invitation = active ? (
    <Stack gap={2}>
      <Text variant="bodySm" tone="muted">
        {t('intro')}
      </Text>
      <Stack direction="horizontal">{add}</Stack>
    </Stack>
  ) : null;

  // The dialogs keep their place when the first plan arrives, or saving it would open them again.
  return (
    <>
      {objective.savings_plans === 0 ? invitation : plansOf}
      {dialog}
      {target ? (
        <MovementSheet target={target} clock={clock} onClose={() => setTarget(undefined)} />
      ) : null}
      <ConfirmDialog
        open={filling}
        icon={RefreshCw}
        title={t('checkpoints.update')}
        closeLabel={t('dismiss')}
        cancelLabel={t('cancel')}
        confirmLabel={t('checkpoints.confirm')}
        confirmIcon={CircleCheck}
        loading={fill.isPending}
        loadingReason={t('saving')}
        onCancel={() => setFilling(false)}
        onConfirm={() =>
          fill.mutate(objective.id, {
            onSuccess: () => toast(t('checkpoints.done'), { tone: 'success' }),
            onError: (error) => toast(text.explain(error)),
            onSettled: () => setFilling(false),
          })
        }
      >
        {t('checkpoints.about', {
          changes: waiting
            .map((row) =>
              t('checkpoints.change', {
                period: checkpointName(row),
                from: text.money(row.expected_value ?? 0),
                to: text.money(row.proposed_value),
              }),
            )
            .join('; '),
        })}
      </ConfirmDialog>
    </>
  );
}
