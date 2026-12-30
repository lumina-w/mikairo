import { screen, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { HabitDetailDialog } from '@/features/today/detail/habit-detail-dialog';
import { useHabitDay } from '@/features/today/use-habit-day';
import type { Today } from '@/features/today/use-today';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { onDay } from '@/test/clock';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();
const base = example<Today>('getToday');
onDay(base.date);
const item = base.habits[0]!;

function Detail({ readOnly }: { readOnly: boolean }) {
  const day = base.date;
  const nothing = () => undefined;
  const habitDay = useHabitDay({
    item,
    day,
    when: 'today',
    onServing: nothing,
    onOpenSheet: nothing,
  });
  return (
    <HabitDetailDialog
      item={item}
      day={day}
      when="today"
      habitDay={habitDay}
      readOnly={readOnly}
      onClose={nothing}
    />
  );
}

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
});

it.each([
  [true, 0],
  [false, 1],
])('shows a habit to look at only (read only: %s)', async (readOnly, actions) => {
  renderUi(<Detail readOnly={readOnly} />);
  const dialog = await screen.findByRole('dialog', { name: item.habit.title });
  const path = await within(dialog).findByRole('navigation');
  // Every step of the path is a link in both; read only logs nothing.
  expect(within(path).getAllByRole('listitem')).toHaveLength(3);
  expect(within(path).getAllByRole('link')).toHaveLength(3);
  expect(within(dialog).queryAllByRole('button', { name: /250 ml|Registrar/ })).toHaveLength(
    actions,
  );
});
