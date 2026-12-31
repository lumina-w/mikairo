import {
  DetailTable,
  type DetailTableListItem,
  type DetailTableRow,
  Dialog,
  PartsProvider,
  Stack,
  Text,
} from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { HabitMark, type Mark } from '@/features/calendar/habit-mark';
import { countPeriod, dayResultOf, kindOf, occurring } from '@/features/calendar/period-model';
import { type ShareOf, type ShareTarget, shareText } from '@/features/calendar/share-text';
import type { LocalDate } from '@/shared/lib/dates';
import { dayStatusLabelKey } from '@/shared/lib/day-status';
import { dayMark } from '@/shared/lib/status-control';

/** The habits with one result, under its mark. */
interface Group {
  id: string;
  mark: Mark;
  name: string;
  habits: DetailTableListItem[];
}

/** Every habit of a closed day by its result (R3, R4), only the groups that have some. */
function dayGroups({ t, lines, today }: ShareOf, date: LocalDate): Group[] {
  const groups: Group[] = [
    {
      id: 'goal-met',
      mark: { status: 'goal-met' },
      name: t(`common:${dayStatusLabelKey.target}`),
      habits: [],
    },
    {
      id: 'min-met',
      mark: { status: 'min-met' },
      name: t(`common:${dayStatusLabelKey.minimum}`),
      habits: [],
    },
    {
      id: 'protected',
      mark: { status: 'protected' },
      name: t(`common:${dayStatusLabelKey.protected}`),
      habits: [],
    },
    ...(['missed', 'over-limit'] as const).map((status) => ({
      id: status,
      mark: { status },
      name: t(`common:${dayStatusLabelKey.failed}`),
      habits: [],
    })),
    {
      id: 'not-counted',
      mark: { type: 'unscheduled' },
      name: t('calendar:share.notCounted'),
      habits: [],
    },
  ];
  for (const { habit, days } of occurring(lines)) {
    const day = days.find((item) => item.date === date);
    if (!day) continue;
    const mark = dayMark(
      { ...day, total_value: day.value ?? 0, times_result: day.timesResult },
      today,
      habit.kind,
    );
    const result = dayResultOf(day);
    const counted = result === 'met' || result === 'missed';
    // Logged under the minimum, it is missed that day although its mark is not the X.
    const short = result === 'missed' && mark.status === 'in-progress';
    const id = !counted ? 'not-counted' : short ? 'missed' : mark.status;
    const note = short
      ? t('calendar:share.short')
      : counted
        ? undefined
        : day.value
          ? t('calendar:share.outside')
          : t(`common:${dayStatusLabelKey[result === 'free' ? 'empty' : 'not_due']}`);
    groups
      .find((group) => group.id === id)
      ?.habits.push({ id: habit.id, text: habit.title, ...(note ? { note } : {}) });
  }
  return groups.filter(({ habits }) => habits.length > 0);
}

/** The habits of the week by how much each one met of what it had to, with its figures beside it. */
function totalGroups({ t, lines }: ShareOf): Group[] {
  const rows = lines.map((line) => ({ line, counts: countPeriod([line]) }));
  const of = (keep: (row: (typeof rows)[number]) => boolean): DetailTableListItem[] =>
    rows.filter(keep).map(({ line: { habit }, counts }) => ({
      id: habit.id,
      text: habit.title,
      ...(counts.closed > 0 ? { note: t('calendar:share.result', { ...counts }) } : {}),
    }));
  const groups: Group[] = [
    {
      id: 'all',
      mark: { status: 'goal-met' },
      name: t('calendar:share.metAll'),
      habits: of(({ counts }) => counts.closed > 0 && counts.met === counts.closed),
    },
    {
      id: 'part',
      mark: { status: 'in-progress' },
      name: t('calendar:share.metPart'),
      habits: of(({ counts }) => counts.met > 0 && counts.met < counts.closed),
    },
    ...(['build', 'quit'] as const).map((kind) => ({
      id: `none-${kind}`,
      mark: { status: kind === 'quit' ? ('over-limit' as const) : ('missed' as const) },
      name: t('calendar:share.metNone'),
      habits: of(
        ({ line, counts }) =>
          counts.closed > 0 && counts.met === 0 && kindOf(line.habit) === kind,
      ),
    })),
    {
      id: 'waiting',
      mark: { status: 'pending' },
      name: t('calendar:share.waiting'),
      habits: of(({ line, counts }) => line.occurs && counts.closed === 0),
    },
  ];
  return groups.filter(({ habits }) => habits.length > 0);
}

/** The habits behind a percentage of the week: those of a day, of an area that day, or its total. */
export function ShareDialog({
  share,
  today,
  onClose,
}: {
  share: ShareTarget;
  today: LocalDate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['week', 'common', 'calendar', 'today']);
  const of: ShareOf = { ...share, t, today, locale: i18n.language };
  const text = shareText(of);
  if (!text) return null;
  const groups = share.date ? dayGroups(of, share.date) : totalGroups(of);
  const rows = groups.map(
    ({ id, mark, name, habits }): DetailTableRow => ({
      id,
      cells: {
        result: (
          <Stack direction="horizontal" gap={2} align="center">
            {/* The name beside the mark says the same. */}
            <span aria-hidden="true">
              <HabitMark mark={mark} label={name} size="sm" />
            </span>
            <Stack gap={1}>
              {name}
              <Text as="span" tone="muted" variant="caption">
                {t('calendar:table.habits', { count: habits.length })}
              </Text>
            </Stack>
          </Stack>
        ),
        habits: { items: habits },
      },
    }),
  );
  return (
    // One table that scrolls whole, never split in pages.
    <PartsProvider words={undefined}>
      <Dialog
        open
        onClose={onClose}
        title={text.title}
        size="lg"
        closeLabel={t('calendar:day.close')}
      >
        <Stack gap={3}>
          <Stack gap={1}>
            <Text as="p" variant="title">
              {text.figure}
            </Text>
            <Text as="p" tone="muted" variant="bodySm">
              {t(share.date ? 'calendar:share.how' : 'calendar:share.howWeek')}
            </Text>
            {text.provisional ? (
              <Text as="p" tone="muted">
                {text.provisional}
              </Text>
            ) : null}
          </Stack>
          <DetailTable
            caption={text.title}
            size="md"
            columns={[
              {
                id: 'result',
                header: t('calendar:share.columns.result'),
                tone: 'strong',
                width: 'fit',
              },
              { id: 'habits', header: t('calendar:share.columns.habits') },
            ]}
            rows={rows}
          />
        </Stack>
      </Dialog>
    </PartsProvider>
  );
}
