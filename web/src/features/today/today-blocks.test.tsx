import { act, screen, within } from '@testing-library/react';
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
  const show = (when: 'later' | 'past' | 'today') =>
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

  it.each([
    ['past', 'Ya no se puede empezar: ese día ya pasó.'],
    ['later', 'Todavía no se puede empezar: el bloque es de otro día.'],
  ] as const)('shows the blocks of a %s day, closed (R1)', (when, reason) => {
    show(when);
    const buttons = screen.getAllByRole('button', { name: /^Empezar enfoque/ });
    expect(buttons).toHaveLength(3);
    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription(reason);
    }
  });

  it('names the blocks each one overlaps, and none when they only touch', () => {
    renderUi(
      <TodayBlocks
        blocks={[
          block('Escribir', '16:30', '18:00'),
          block('Leer', '17:00', '17:30'),
          block('Reunión', '17:30', '18:30'),
          block('Cena', '18:30', '19:00'),
        ]}
        habits={base.habits}
        when="today"
        readAt={NOW}
        timeZone="UTC"
      />,
    );
    const card = (title: string) => within(screen.getByText(title, { exact: true }).closest('li')!);
    expect(card('Escribir').getByText('Se cruza con Leer y Reunión')).toBeInTheDocument();
    expect(card('Leer').getByText('Se cruza con Escribir')).toBeInTheDocument();
    expect(card('Reunión').getByText('Se cruza con Escribir')).toBeInTheDocument();
    expect(card('Cena').queryByText(/Se cruza con/)).not.toBeInTheDocument();
  });
});
