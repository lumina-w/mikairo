import {
  BacklogPickerSheet,
  Banner,
  Button,
  CalendarBlockCard,
  PageTemplate,
  PlanItemRow,
  RadioCardGroup,
  Stack,
  Stepper,
  Text,
} from '@mikairo/ui';
import { ListPlus, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { itemsOf, stagesOf } from '@/features/habits/habit-plan/backlog-order';
import { useBacklog } from '@/features/habits/habit-plan/use-backlog';
import {
  type DraftEntry,
  moveDraft,
  movedMark,
  movedFromPrevious,
  PLAN_LIMIT,
} from '@/features/sessions/session-plan';
import { useSessionStore } from '@/features/sessions/session-store';
import type { TimerConfig } from '@/features/sessions/timer';
import { useFocusPresets } from '@/features/sessions/use-presets';
import { useStartableBlocks } from '@/features/sessions/use-startable-block';
import { useOnline } from '@/shared/hooks/use-online';
import { db } from '@/shared/offline/db';

const CUSTOM = 'custom';

/**
 * `/sessions/setup?habit=` (flow 16): the timer preset and the plan of the session, which opens
 * with the items the previous session left pending, marked moved (decision 4). Starting works
 * offline (decision 6); online the session is attached to the startable block.
 */
export function SessionSetupPage() {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const habitId = params.get('habit') ?? '';
  const online = useOnline();
  const me = useMe();
  const habit = useLiveQuery(async () => (await db.habits.get(habitId)) ?? null, [habitId]);
  const presets = useFocusPresets();
  const backlog = useBacklog(habitId, online);
  const [block] = useStartableBlocks([habitId], online);
  const active = useSessionStore((store) => store.active);
  const start = useSessionStore((store) => store.start);
  const [presetId, setPresetId] = useState('');
  const [custom, setCustom] = useState<TimerConfig>({
    work_minutes: 25,
    break_minutes: 5,
    long_break_minutes: null,
    cycles: 4,
  });
  const [plan, setPlan] = useState<DraftEntry[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [starting, setStarting] = useState(false);

  // The moved items come from the device's own copy of the previous session (decision 4).
  useEffect(() => {
    let cancelled = false;
    void movedFromPrevious(habitId).then((moved) => {
      if (!cancelled) setPlan((current) => current ?? moved);
    });
    return () => {
      cancelled = true;
    };
  }, [habitId]);

  if (!habitId || habit === null) return <Navigate to="/sessions" replace />;
  if (habit === undefined || plan === null) return <PageLoader />;
  if (active) return <Navigate to="/sessions/active" replace />;

  const locale = i18n.language;
  const presetList = presets.data ?? [];
  const chosen = presetId || presetList[0]?.id || CUSTOM;
  const preset = presetList.find((item) => item.id === chosen);
  const config: TimerConfig = preset ?? custom;
  const instance = block?.data?.instance ?? null;
  const noBlock = online && block?.isSuccess === true && !instance;
  const data = backlog.data;
  const planned = new Set(plan.map((entry) => entry.item));
  const groups = data
    ? [
        { id: 'loose', title: t('setup.noStage'), stage: null },
        ...stagesOf(data).map((stage) => ({ id: stage.id, title: stage.title, stage: stage.id })),
      ]
        .map((group) => ({
          id: group.id,
          title: group.title,
          items: itemsOf(data, group.stage)
            .filter((item) => !item.done_at && !planned.has(item.id))
            .map((item) => ({ id: item.id, title: item.title })),
        }))
        .filter((group) => group.items.length)
    : [];
  const titleOf = (id: string) => data?.items.find((item) => item.id === id)?.title ?? '';

  const onStart = async () => {
    setStarting(true);
    await start({
      habitId: habit.id,
      habitTitle: habit.title,
      config,
      presetId: preset?.id ?? null,
      eventInstance: instance?.id ?? null,
      blockEnd: instance ? Date.parse(instance.end_at) : null,
      plan,
    });
    await navigate('/sessions/active', { replace: true });
  };

  const field = (key: 'work_minutes' | 'break_minutes' | 'cycles') => (
    <Stack gap={1} key={key}>
      <Text as="span" variant="label" id={`custom-${key}`}>
        {t(`setup.custom.${key}`)}
      </Text>
      <Stepper
        aria-labelledby={`custom-${key}`}
        value={custom[key]}
        step={key === 'cycles' ? 1 : 5}
        min={key === 'break_minutes' ? 0 : 1}
        max={key === 'cycles' ? 12 : 180}
        locale={locale}
        labels={{
          decrease: t('setup.custom.decrease', { field: t(`setup.custom.${key}`) }),
          increase: t('setup.custom.increase', { field: t(`setup.custom.${key}`) }),
          minimumReached: t('setup.custom.minimum'),
          maximumReached: t('setup.custom.maximum'),
        }}
        onValueChange={(value) => setCustom((current) => ({ ...current, [key]: value }))}
      />
    </Stack>
  );

  return (
    <PageTemplate
      title={t('setup.title')}
      description={habit.title}
      actions={
        <Button type="button" variant="ghost" onClick={() => void navigate('/sessions')}>
          {t('setup.back')}
        </Button>
      }
    >
      <Stack gap={6}>
        {!online ? (
          <Banner
            tone="info"
            title={t('setup.offlineTitle')}
            dismissLabel={t('list.dismiss')}
            action={null}
          >
            {t('setup.offlineBody')}
          </Banner>
        ) : null}
        {noBlock ? (
          <Banner
            tone="warning"
            title={t('setup.noBlockTitle')}
            dismissLabel={t('list.dismiss')}
            action={null}
          >
            {t('list.noBlock')}
          </Banner>
        ) : null}
        {instance ? (
          <CalendarBlockCard
            title={instance.title}
            start={instance.start_at}
            end={instance.end_at}
            habits={habit.title}
            locale={locale}
            timeZone={me.data?.timezone}
          />
        ) : null}
        <Stack gap={3}>
          <RadioCardGroup
            legend={t('setup.preset')}
            columns={2}
            value={chosen}
            onValueChange={setPresetId}
            options={[
              ...presetList.map((item) => ({
                value: item.id,
                label: item.name,
                description: t('setup.presetDetail', {
                  focus: item.work_minutes,
                  break: item.break_minutes,
                  cycles: item.cycles,
                }),
              })),
              { value: CUSTOM, label: t('setup.customPreset'), description: t('setup.customHint') },
            ]}
          />
          {chosen === CUSTOM ? (
            <Stack direction="horizontal" gap={4} wrap>
              {field('work_minutes')}
              {field('break_minutes')}
              {field('cycles')}
            </Stack>
          ) : null}
        </Stack>
        <Stack as="section" gap={3} aria-labelledby="setup-plan">
          <Text as="h2" variant="heading3" id="setup-plan">
            {t('setup.plan')}
          </Text>
          <Text tone="muted">
            {plan.length
              ? t('setup.planCount', { count: plan.length, limit: PLAN_LIMIT })
              : t('setup.planEmpty')}
          </Text>
          {plan.length ? (
            <Stack as="ul" gap={1} aria-label={t('setup.plan')}>
              {plan.map((entry, index) => (
                <PlanItemRow
                  key={entry.item}
                  as="li"
                  divider={index > 0}
                  variant="setup"
                  title={entry.title}
                  {...movedMark(entry.moved, t('plan.moved'))}
                  move={{
                    label: t('plan.moveItem', { item: entry.title }),
                    instructions: t('plan.moveInstructions'),
                    onMove: (direction) => setPlan(moveDraft(plan, entry.item, direction)),
                  }}
                  remove={{
                    label: t('plan.remove', { item: entry.title }),
                    onRemove: () => setPlan(plan.filter((other) => other.item !== entry.item)),
                  }}
                />
              ))}
            </Stack>
          ) : null}
          <Stack direction="horizontal">
            <Button
              type="button"
              variant="secondary"
              icon={ListPlus}
              {...(plan.length >= PLAN_LIMIT
                ? blockedBy(t('plan.limit', { limit: PLAN_LIMIT }))
                : {})}
              onClick={() => setPicking(true)}
            >
              {t('plan.addFromBacklog')}
            </Button>
          </Stack>
        </Stack>
        <Stack direction="horizontal">
          <Button
            type="button"
            icon={Play}
            {...(noBlock
              ? blockedBy(t('list.noBlock'))
              : starting
                ? blockedBy(t('setup.starting'))
                : {})}
            onClick={() => void onStart()}
          >
            {t('setup.start')}
          </Button>
        </Stack>
      </Stack>
      <BacklogPickerSheet
        open={picking}
        title={t('plan.addFromBacklog')}
        description={habit.title}
        groups={groups}
        plannedCount={plan.length}
        limit={PLAN_LIMIT}
        limitReason={t('plan.limit', { limit: PLAN_LIMIT })}
        emptyLabel={t('plan.nothingPending')}
        addLabel={(count) => t('plan.add', { count })}
        addDisabledReason={t('plan.pickOne')}
        cancelLabel={t('plan.cancel')}
        closeLabel={t('plan.close')}
        countLabel={(count, limit) => t('plan.inPlan', { count, limit })}
        locale={locale}
        onClose={() => setPicking(false)}
        onAdd={(ids) => {
          setPlan([...plan, ...ids.map((id) => ({ item: id, title: titleOf(id), moved: false }))]);
          setPicking(false);
        }}
      />
    </PageTemplate>
  );
}
