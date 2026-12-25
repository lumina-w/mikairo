import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  StartableHabitRow,
  type StartableHabitRowProps,
} from '@/components/molecules/startable-habit-row';

const common = {
  habit: 'Write the thesis',
  locale: 'en-US',
  timeZone: 'UTC',
  startLabel: 'Start',
  onStart: () => undefined,
};

const startable: StartableHabitRowProps = {
  ...common,
  state: 'startable',
  blockStart: '2026-12-21T13:00:00Z',
  blockEnd: '2026-12-21T15:00:00Z',
  blockLabel: (range) => `Block ${range}`,
};

/** The text as Testing Library matches it, every run of white space as one space. */
const plain = (text: string) => text.replace(/\s+/g, ' ');

const time = (options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });

describe('StartableHabitRow', () => {
  it('shows the habit, its block in the locale and an enabled Start named with the habit (WCAG 1.3.1, 2.4.6)', async () => {
    const onStart = vi.fn();
    render(<StartableHabitRow {...startable} onStart={onStart} />);
    const range = time().formatRange(
      new Date('2026-12-21T13:00:00Z'),
      new Date('2026-12-21T15:00:00Z'),
    );
    expect(screen.getByText(plain(`Block ${range}`))).toBeInTheDocument();
    const start = screen.getByRole('button', { name: 'Start Write the thesis' });
    expect(start).not.toHaveAttribute('aria-disabled');
    await userEvent.click(start);
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('starts from the keyboard: Tab reaches Start and Enter runs it (WCAG 2.1.1)', async () => {
    const onStart = vi.fn();
    render(<StartableHabitRow {...startable} onStart={onStart} />);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Start Write the thesis' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('blocks Start with its reason while another session runs (WCAG 4.1.2)', async () => {
    const onStart = vi.fn();
    render(
      <StartableHabitRow
        {...startable}
        onStart={onStart}
        startDisabled
        startDisabledReason="Another session is running"
      />,
    );
    const start = screen.getByRole('button', { name: 'Start Write the thesis' });
    expect(start).toHaveAttribute('aria-disabled', 'true');
    expect(start).toHaveAccessibleDescription('Another session is running');
    await userEvent.click(start);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('shows the next block and keeps Start focusable with its reason', async () => {
    const onStart = vi.fn();
    render(
      <StartableHabitRow
        {...common}
        onStart={onStart}
        state="upcoming"
        nextBlockStart="2026-12-21T19:30:00Z"
        nextBlockLabel={(at) => `Next block ${at}`}
        startDisabledReason="Starts 5 minutes before the block"
      />,
    );
    expect(
      screen.getByText(plain(`Next block ${time().format(new Date('2026-12-21T19:30:00Z'))}`)),
    ).toBeInTheDocument();
    const start = screen.getByRole('button', { name: 'Start Write the thesis' });
    await userEvent.tab();
    expect(start).toHaveFocus();
    expect(start).toHaveAccessibleDescription('Starts 5 minutes before the block');
    await userEvent.keyboard('{Enter}');
    expect(onStart).not.toHaveBeenCalled();
  });

  it('formats the next block with the options the product passes', () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
    };
    render(
      <StartableHabitRow
        {...common}
        state="upcoming"
        nextBlockStart="2026-12-22T13:00:00Z"
        nextBlockLabel={(at) => `Next block ${at}`}
        timeFormat={options}
        startDisabledReason="No block now"
      />,
    );
    expect(
      screen.getByText(
        plain(`Next block ${time(options).format(new Date('2026-12-22T13:00:00Z'))}`),
      ),
    ).toBeInTheDocument();
  });

  it('shows no block line when the series has no next block', () => {
    const { container } = render(
      <StartableHabitRow {...common} state="upcoming" startDisabledReason="No upcoming block" />,
    );
    expect(container.querySelector('[data-part="block"]')).not.toBeInTheDocument();
  });

  it('shows the fix of a failed precondition and blocks Start with the reason', () => {
    render(
      <StartableHabitRow
        {...common}
        state="blocked"
        startDisabledReason="Your calendar is not connected"
        fix={<a href="/settings/calendar">Connect Google Calendar</a>}
      />,
    );
    expect(screen.getByRole('link', { name: 'Connect Google Calendar' })).toHaveAttribute(
      'href',
      '/settings/calendar',
    );
    const start = screen.getByRole('button', { name: 'Start Write the thesis' });
    expect(start).toHaveAttribute('aria-disabled', 'true');
    expect(start).toHaveAccessibleDescription('Your calendar is not connected');
  });

  it('draws the category dot hidden from assistive technology, the name saying the habit (WCAG 1.4.1)', () => {
    const { container } = render(<StartableHabitRow {...startable} color="teal" />);
    const dot = container.querySelector('[data-color="teal"]');
    expect(dot).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Write the thesis')).toBeVisible();
  });

  it('renders as a list item with a divider', () => {
    render(
      <ul>
        <StartableHabitRow {...startable} as="li" divider />
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item).toHaveClass('not-first:border-t');
    expect(item).toHaveAttribute('data-state', 'startable');
  });
});
