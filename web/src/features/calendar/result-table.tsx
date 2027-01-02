import {
  DetailTable,
  type DetailTableCell,
  type DetailTableListItem,
  Stack,
  Text,
} from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { HabitMark, type Mark } from '@/features/calendar/habit-mark';
import type { HabitSummary } from '@/features/calendar/period-model';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import { areaColor } from '@/shared/lib/life-areas';

export interface ResultHabit {
  habit: HabitSummary;
  /** What was logged and why it counts as it does, under the name. */
  note?: string | undefined;
  onSelect?: (() => void) | undefined;
}

/** The habits with one result, under its mark. */
export interface ResultColumn {
  id: string;
  mark: Mark;
  name: string;
  habits: readonly ResultHabit[];
}

/**
 * The habits behind a percentage, a column per result: in each one they hang from their area, in
 * the order of the table of the week.
 */
export function ResultTable({
  caption,
  columns,
  group,
}: {
  caption: string;
  columns: readonly ResultColumn[];
  /** The group whose percentage was opened: its own area is not repeated over its habits. */
  group?: string | undefined;
}) {
  const { t, i18n } = useTranslation('calendar');
  const locale = i18n.language;
  const { compare } = new Intl.Collator(locale);
  const names = new Map((useLifeTree().data ?? []).map((area) => [area.key, nameIn(area, locale)]));
  const nameOf = (area: HabitSummary['area']) => names.get(area) ?? area;

  const itemsOf = (habits: readonly ResultHabit[]): DetailTableListItem[] =>
    [...habits]
      .sort((a, b) => compare(a.habit.title, b.habit.title))
      .map(({ habit, note, onSelect }) => ({
        id: habit.id,
        text: habit.title,
        color: areaColor[habit.area] ?? 'slate',
        ...(note ? { note } : {}),
        ...(onSelect ? { onSelect } : {}),
      }));
  const everyArea = new Set(columns.flatMap(({ habits }) => habits.map(({ habit }) => habit.area)));
  const ownArea = [...everyArea].every((area) => nameOf(area) === group);
  const cellOf = (habits: readonly ResultHabit[]): DetailTableCell => {
    if (habits.length === 0)
      return (
        <Text as="span" tone="muted" variant="bodySm">
          {t('share.none')}
        </Text>
      );
    if (ownArea) return { items: itemsOf(habits) };
    return {
      groups: [...new Set(habits.map(({ habit }) => habit.area))]
        .map((area) => ({
          id: area,
          label: nameOf(area),
          items: itemsOf(habits.filter(({ habit }) => habit.area === area)),
        }))
        .sort((a, b) => compare(a.label, b.label)),
    };
  };

  return (
    <DetailTable
      caption={caption}
      layout="columns"
      size="md"
      columns={columns.map(({ id, mark, name, habits }) => ({
        id,
        header: name,
        detail: t('table.habits', { count: habits.length }),
        mark: <HabitMark mark={mark} label={name} size="sm" />,
      }))}
      rows={[
        {
          id: 'habits',
          cells: Object.fromEntries(columns.map(({ id, habits }) => [id, cellOf(habits)])),
        },
      ]}
    />
  );
}

/** The figure of a percentage and what it is, over its habits. */
export function ShareFigure({
  figure,
  how,
  provisional,
}: {
  figure: string;
  how: string;
  provisional: string | undefined;
}) {
  return (
    <Stack gap={1}>
      <Text as="p" variant="title">
        {figure}
      </Text>
      <Text as="p" tone="muted" variant="bodySm">
        {how}
      </Text>
      {provisional ? (
        <Text as="p" tone="muted">
          {provisional}
        </Text>
      ) : null}
    </Stack>
  );
}
