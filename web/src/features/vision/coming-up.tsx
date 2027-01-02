import {
  Button,
  CategoryDot,
  Dialog,
  type DialogAction,
  type DialogActions,
  Icon,
  ListRow,
  ListSection,
  Stack,
  Text,
} from '@mikairo/ui';
import { ArrowLeft, CalendarDays, Flag, LockOpen } from 'lucide-react';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import {
  byMonth,
  daysUntil,
  isSoon,
  type UpcomingEvent,
  type UpcomingItem,
} from '@/features/vision/upcoming';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

/** How many events show on the page; the others are in "See everything coming up". */
const SHOWN = 4;
const ICON = {
  checkpoints_close: Flag,
  quarter_opens: LockOpen,
  deadline: CalendarDays,
} as const;

function useEventText(today: LocalDate) {
  const { t, i18n } = useTranslation('vision');
  const { periodName } = useVisionText();
  return {
    name: ({ kind, items, quarter, month }: UpcomingEvent) => {
      const period = month
        ? periodName({ span: 'month', number: month })
        : periodName({ span: 'quarter', number: quarter ?? 1 });
      const [only] = items;
      if (month)
        return items.length === 1 && only
          ? t('overview.monthCloseOf', { title: only.objective.title, period })
          : t('overview.monthClose', { count: items.length, period });
      return items.length === 1 && only
        ? t(`overview.eventOf.${kind}`, { title: only.objective.title, period })
        : t(`overview.event.${kind}`, { count: items.length, period });
    },
    when: ({ date }: UpcomingEvent) => {
      const days = daysUntil(date, today);
      const left =
        days === 0
          ? t('overview.when.today')
          : days === 1
            ? t('overview.when.tomorrow')
            : t('overview.when.inDays', { count: days });
      return `${formatLocalDate(date, i18n.language, { day: 'numeric', month: 'long' })} · ${left}`;
    },
  };
}

/** An event: one objective leads to its summary, several to the list of them. */
function EventRow({
  divider = false,
  event,
  today,
  onDetail,
  onOpen,
}: {
  /** A line over the row, for a list of one column. */
  divider?: boolean;
  event: UpcomingEvent;
  today: LocalDate;
  onDetail: (event: UpcomingEvent) => void;
  onOpen: (objective: OpenedObjective) => void;
}) {
  const text = useEventText(today);
  const row = {
    as: 'li',
    divider,
    leading: (
      <Icon icon={ICON[event.kind]} tone={isSoon(event.date, today) ? 'warning' : 'muted'} />
    ),
    title: text.name(event),
    description: text.when(event),
  } as const;
  const [only] = event.items;
  return event.items.length === 1 && only ? (
    <ListRow {...row} control="chevron" asChild>
      <ObjectiveLink objective={only.objective} onOpen={onOpen} />
    </ListRow>
  ) : (
    <ListRow {...row} control="chevron" onClick={() => onDetail(event)} />
  );
}

/** The objectives of an event: what each one expects by then and how it goes. */
function EventObjectives({
  event: { items },
  label,
  onOpen,
}: {
  event: UpcomingEvent;
  label: string;
  onOpen: (objective: OpenedObjective) => void;
}) {
  const { t } = useTranslation('vision');
  const { amount, checkpointName, pace } = useVisionText();
  const { areaOf } = useVisionAreas();
  const describe = ({ objective, checkpoint }: UpcomingItem) => {
    const expected = checkpoint?.expected_value ?? null;
    // Its half-year and its last quarter close on the same day.
    const twice = items.filter((item) => item.objective.id === objective.id).length > 1;
    return [
      areaOf(objective.area).name,
      checkpoint && twice ? checkpointName(checkpoint) : undefined,
      ...(checkpoint && expected !== null
        ? [
            t('overview.expected', { value: amount(objective, expected) }),
            t('overview.current', {
              value: amount(objective, objective.current_value ?? objective.start_value ?? 0),
            }),
          ]
        : [checkpoint?.expected_text, pace(objective)]),
    ]
      .filter(Boolean)
      .join(' · ');
  };
  return (
    <Stack as="ul" gap={1} aria-label={label}>
      {items.map((item) => (
        <ListRow
          key={item.checkpoint?.id ?? item.objective.id}
          as="li"
          divider
          leading={<CategoryDot color={areaOf(item.objective.area).color} />}
          title={item.objective.title}
          description={describe(item)}
          control="chevron"
          asChild
        >
          <ObjectiveLink objective={item.objective} onOpen={onOpen} />
        </ListRow>
      ))}
    </Stack>
  );
}

/** What the dialog shows: every date, or one event and whether it came from them. */
type Shown = { event?: UpcomingEvent; fromAll: boolean };

/**
 * What comes next in the year (flow 28, step 4): one row per event with how long is left. The
 * detail of an event and all the dates share one dialog, which closes before the summary of an
 * objective opens: a dialog never goes over another.
 */
export function ComingUp({
  events,
  today,
  onOpen,
  onPlan,
}: {
  events: readonly UpcomingEvent[];
  today: LocalDate;
  onOpen: (objective: OpenedObjective) => void;
  /** Shows a quarter in its view. */
  onPlan: (quarter: number) => void;
}) {
  const { t, i18n } = useTranslation('vision');
  const text = useEventText(today);
  const [shown, setShown] = useState<Shown>();
  const close = () => setShown(undefined);
  const leave = (next: () => void) => {
    flushSync(close);
    // The closed dialog gives the focus back in a task of its own; what opens next takes it after.
    setTimeout(next);
  };
  const open = (objective: OpenedObjective) => leave(() => onOpen(objective));
  const event = shown?.event;
  const quarter = event?.kind === 'quarter_opens' ? event.quarter : undefined;
  const plan: DialogAction | undefined = quarter
    ? {
        variant: 'primary',
        icon: LockOpen,
        label: t('overview.seeQuarter'),
        onSelect: () => leave(() => onPlan(quarter)),
      }
    : undefined;
  const back: DialogAction | undefined =
    event && shown.fromAll
      ? {
          variant: 'secondary',
          icon: ArrowLeft,
          label: t('overview.backToAll'),
          onSelect: () => setShown({ fromAll: true }),
        }
      : undefined;
  const actions: DialogActions | undefined =
    plan && back ? [plan, back] : plan ? [plan] : back && [back];
  return (
    <Stack as="section" gap={2} aria-labelledby="vision-upcoming">
      <Text as="h2" id="vision-upcoming" variant="eyebrow" tone="muted">
        {t('overview.upcoming')}
      </Text>
      <Stack as="ul" columns={2} gap={2} aria-labelledby="vision-upcoming">
        {events.slice(0, SHOWN).map((item) => (
          <EventRow
            key={item.key}
            event={item}
            today={today}
            onDetail={(next) => setShown({ event: next, fromAll: false })}
            onOpen={onOpen}
          />
        ))}
      </Stack>
      {events.length > SHOWN ? (
        <Stack direction="horizontal" justify="end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShown({ fromAll: true })}
          >
            {t('overview.seeUpcoming')}
          </Button>
        </Stack>
      ) : null}
      {shown ? (
        <Dialog
          open
          title={event ? text.name(event) : t('overview.upcoming')}
          {...(event ? { description: text.when(event) } : {})}
          closeLabel={t('dismiss')}
          onClose={close}
          {...(actions ? { actions } : {})}
        >
          {event ? (
            <EventObjectives event={event} label={text.name(event)} onOpen={open} />
          ) : (
            <Stack gap={5}>
              {byMonth(events).map(({ month, events: items }) => (
                <ListSection
                  key={month}
                  headingLevel="h3"
                  title={capitalizeFirst(
                    formatLocalDate(`${month}-01`, i18n.language, {
                      month: 'long',
                      year: 'numeric',
                    }),
                    i18n.language,
                  )}
                >
                  {items.map((item) => (
                    <EventRow
                      key={item.key}
                      divider
                      event={item}
                      today={today}
                      onDetail={(next) => setShown({ event: next, fromAll: true })}
                      onOpen={open}
                    />
                  ))}
                </ListSection>
              ))}
            </Stack>
          )}
        </Dialog>
      ) : null}
    </Stack>
  );
}
