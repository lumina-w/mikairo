import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayBlocks } from '@/features/today/today-blocks';
import type { Today } from '@/features/today/use-today';
import { example } from '@/mocks/examples';
import { renderUi } from '@/test/render';

const base = example<Today>('getToday');
const at = (time: string) => `2026-11-09T${time}:00Z`;
const block = (id: string, start: string, end: string, inProgress = false) => ({
  ...base.calendar_blocks[0]!,
  instance: id,
  title: id,
  start_at: at(start),
  end_at: at(end),
  in_progress: inProgress,
});
const NOW = Date.parse(at('15:59'));

beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => void vi.useRealTimers());

describe('the blocks of Today', () => {
  const show = (when: 'past' | 'today') =>
    renderUi(
      <TodayBlocks
        blocks={[
          block('Antes', '12:00', '13:00'),
          block('Ahora', '14:00', '16:00', when === 'today'),
          block('Después', '20:00', '21:00'),
        ]}
        habits={base.habits}
        when={when}
        readAt={NOW}
        timeZone="UTC"
      />,
    );

  it('counts the ones that ended and keeps up with the clock', () => {
    show('today');
    expect(
      screen.getByRole('region', { name: 'Bloques de hoy · 1 de 3 terminados' }),
    ).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(61_000));
    expect(
      screen.getByRole('region', { name: 'Bloques de hoy · 2 de 3 terminados' }),
    ).toBeInTheDocument();
  });
});
