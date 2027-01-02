import {
  Banner,
  Button,
  type ButtonDisabledProps,
  CalendarBlockCard,
  ListRow,
  PlanItemRow,
  RadioCardGroup,
  Stack,
  Stepper,
  StepDialogFields,
  Text,
} from '@mikairo/ui';
import { ListPlus } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useBacklog } from '@/features/habits/habit-plan/use-backlog';
import { PlanPicker } from '@/features/sessions/plan-picker';
import {
  type DraftEntry,
  moveDraft,
  movedFromPrevious,
  movedMark,
  PLAN_LIMIT,
} from '@/features/sessions/session-plan';
import { blocksOf, startableBlock } from '@/features/sessions/session-blocks';
import { useSessionStore } from '@/features/sessions/session-store';
import type { TimerConfig } from '@/features/sessions/timer';
import { useNow } from '@/features/sessions/use-now';
import { useDefaultPreset } from '@/features/sessions/use-presets';
import { useDayEvents } from '@/features/sessions/use-session-blocks';
import { useStartableBlocks } from '@/features/sessions/use-startable-block';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

const CUSTOM = 'custom';

const FALLBACK: TimerConfig = {
  work_minutes: 25,
  break_minutes: 5,
  long_break_minutes: null,
  cycles: 4,
};

/** Only the lengths of a preset, which the session keeps a copy of. */
const configOf = ({
  work_minutes,
  break_minutes,
  long_break_minutes,
  cycles,
}: TimerConfig): TimerConfig => ({ work_minutes, break_minutes, long_break_minutes, cycles });

export interface SessionSetup {
  /** Whether the timer and the plan are known, so a start takes the right ones. */
  ready: boolean;
  /** Offline, or without a block to start in. */
  notices: ReactNode;
  /** The block the session joins. */
  block: ReactNode;
  timer: ReactNode;
  plan: ReactNode;
  /** The sheet of the plan, to place outside any dialog. */
  overlays: ReactNode;
  /** The sheet is open; a dialog steps aside meanwhile, since sheets go under dialogs. */
  covered: boolean;
  /** Why the session cannot start now. */
  blocked: ButtonDisabledProps;
  start: () => Promise<void>;
}

/**
 * What a session needs before it starts (flow 16, step 2): the timer, already set to the default
 * preset of Settings, and the plan, which opens with the items the previous session left pending,
 * marked moved (decision 4). Starting works offline (decision 6); online the session is attached
 * to the startable block. The setup page and the dialog draw the same parts.
 */
export function useSessionSetup({
  habitId,
  habitTitle,
  inDialog = false,
}: {
  /** Empty until a habit is chosen. */
  habitId: string;
  habitTitle: string;
  /** In the dialog: the chosen timer in a line, with the choice behind a button. */
  inDialog?: boolean;
}): SessionSetup {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const locale = i18n.language;
  const online = useOnline();
  const me = useMe();
  // Offline, the block opens and ends while the setup is on screen.
  const now = useNow(!online);
  const { presets: presetList, preset: byDefault, loading } = useDefaultPreset();
  const backlog = useBacklog(habitId, online);
  const [block] = useStartableBlocks(habitId ? [habitId] : [], online);
  const events = useDayEvents(todayIn(me.data?.timezone ?? 'UTC'), {
    enabled: online && me.data !== undefined,
  });
  const startSession = useSessionStore((store) => store.start);
  const [presetId, setPresetId] = useState('');
  const [ownTimes, setOwnTimes] = useState<TimerConfig | null>(null);
  const [draft, setDraft] = useState<{ habit: string; entries: DraftEntry[] } | null>(null);
  const [picking, setPicking] = useState(false);
  const [starting, setStarting] = useState(false);
  const [choosing, setChoosing] = useState(!inDialog);

  // The moved items come from the device's own copy of the previous session (decision 4).
  useEffect(() => {
    let cancelled = false;
    void movedFromPrevious(habitId).then((moved) => {
      if (!cancelled)
        setDraft((current) =>
          current?.habit === habitId ? current : { habit: habitId, entries: moved },
        );
    });
    return () => {
      cancelled = true;
    };
  }, [habitId]);

  const plan = draft?.habit === habitId ? draft.entries : [];
  const setPlan = (entries: DraftEntry[]) => setDraft({ habit: habitId, entries });
  // The person's own times start from the default ones.
  const custom = ownTimes ?? configOf(byDefault ?? FALLBACK);
  const chosen = presetId || byDefault?.id || CUSTOM;
  const preset = presetList.find((item) => item.id === chosen);
  const config = configOf(preset ?? custom);
  // Offline, the block and its end come from the calendar the device read last.
  const offlineBlock = () => {
    const found = startableBlock(habitId, blocksOf(events.data ?? [], [habitId], now), now);
    return events.data?.find((event) => event.id === found?.block.instance) ?? null;
  };
  const instance = online ? (block?.data?.instance ?? null) : offlineBlock();
  const checking = online && block?.isLoading === true;
  const noBlock = online && block?.isSuccess === true && !instance;
  // Two blocks that share their time: only the first one takes a session (R15).
  const clash = block?.data?.overlaps_with;
  const noBlockReason = clash ? t('setup.clash', { title: clash }) : t('list.noBlock');
  const detailOf = (item: TimerConfig) =>
    t('setup.presetDetail', {
      focus: item.work_minutes,
      break: item.break_minutes,
      cycles: item.cycles,
    });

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
        max={key === 'cycles' ? 12 : key === 'break_minutes' ? 60 : 180}
        locale={locale}
        labels={{
          decrease: t('setup.custom.decrease', { field: t(`setup.custom.${key}`) }),
          increase: t('setup.custom.increase', { field: t(`setup.custom.${key}`) }),
          minimumReached: t('setup.custom.minimum'),
          maximumReached: t('setup.custom.maximum'),
        }}
        onValueChange={(value) => setOwnTimes({ ...custom, [key]: value })}
      />
    </Stack>
  );

  const ownFields = [field('work_minutes'), field('break_minutes'), field('cycles')];

  const start = async () => {
    setStarting(true);
    try {
      await startSession({
        habitId,
        habitTitle,
        config,
        presetId: preset?.id ?? null,
        eventInstance: instance?.id ?? null,
        blockEnd: instance ? Date.parse(instance.end_at) : null,
        plan,
      });
    } finally {
      setStarting(false);
    }
  };

  return {
    ready: draft?.habit === habitId && !loading,
    notices: (
      <>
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
            title={t(clash ? 'setup.clashTitle' : 'setup.noBlockTitle')}
            dismissLabel={t('list.dismiss')}
            action={null}
          >
            {noBlockReason}
          </Banner>
        ) : null}
      </>
    ),
    block: instance ? (
      <CalendarBlockCard
        title={instance.title}
        start={instance.start_at}
        end={instance.end_at}
        habits={habitTitle}
        locale={locale}
        timeZone={me.data?.timezone}
      />
    ) : null,
    timer: choosing ? (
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
              description: detailOf(item),
            })),
            { value: CUSTOM, label: t('setup.customPreset'), description: t('setup.customHint') },
          ]}
        />
        {chosen === CUSTOM ? (
          inDialog ? (
            <StepDialogFields>{ownFields}</StepDialogFields>
          ) : (
            <Stack direction="horizontal" gap={4} wrap>
              {ownFields}
            </Stack>
          )
        ) : null}
      </Stack>
    ) : (
      <ListRow
        title={t('setup.timerIs', { name: preset?.name ?? t('setup.customPreset') })}
        description={detailOf(config)}
        control="button"
        action={
          <Button type="button" variant="ghost" size="sm" onClick={() => setChoosing(true)}>
            {t('setup.changeTimer')}
          </Button>
        }
      />
    ),
    plan: (
      <Stack as="section" gap={3} aria-labelledby="setup-plan">
        <Text
          {...(inDialog
            ? { as: 'h3' as const, variant: 'label' as const }
            : { as: 'h2' as const, variant: 'heading3' as const })}
          id="setup-plan"
        >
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
    ),
    covered: picking,
    overlays: (
      <PlanPicker
        open={picking}
        habitTitle={habitTitle}
        backlog={backlog.data}
        planned={plan.map((entry) => entry.item)}
        onClose={() => setPicking(false)}
        onAdd={(entries) => {
          setPlan([...plan, ...entries]);
          setPicking(false);
        }}
      />
    ),
    blocked: blockedBy(
      noBlock
        ? noBlockReason
        : checking
          ? t('setup.checking')
          : starting
            ? t('setup.starting')
            : undefined,
    ),
    start,
  };
}
