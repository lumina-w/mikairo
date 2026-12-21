import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { HabitCard } from '@/components/organisms/habit-card';

function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const base = {
  color: 'blue' as const,
  controlLabel: 'Drink water: in progress',
  status: 'in-progress' as const,
  statusLabel: 'In progress',
  title: 'Drink water',
};

describe('HabitCard', () => {
  it('is an article named by its title heading, which links to the habit', () => {
    render(<HabitCard {...base} href="/habits/1" meta="Health · Daily" />);
    expect(screen.getByRole('article', { name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Drink water' })).toHaveAttribute('href', '/habits/1');
    expect(screen.getByText('Health · Daily')).toBeInTheDocument();
  });

  it('renders the title as the router link it is given', () => {
    render(<HabitCard {...base} link={<RouterLink to="/habits/2" />} />);
    expect(screen.getByRole('link', { name: 'Drink water' })).toHaveAttribute('href', '/habits/2');
  });

  it('shows the status control as a display without onStatusClick', () => {
    render(<HabitCard {...base} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Drink water: in progress' })).toBeInTheDocument();
  });

  it('makes the control a toggle for a yes or no habit', async () => {
    const onStatusClick = vi.fn();
    render(
      <HabitCard
        {...base}
        controlLabel="Mark Meditate done"
        onStatusClick={onStatusClick}
        pressed={false}
        status="pending"
        statusLabel="To do"
        title="Meditate"
      />,
    );
    const control = screen.getByRole('button', { name: 'Mark Meditate done' });
    expect(control).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(control);
    expect(onStatusClick).toHaveBeenCalledOnce();
  });

  it('draws the progress with its words and colours the bar by status', () => {
    render(
      <HabitCard
        {...base}
        progress={{
          max: 2000,
          minimum: 1500,
          summary: '1.6 L · min 1.5 L · target 2 L',
          value: 1600,
          valueText: '1.6 L of 2 L, minimum met',
        }}
        status="min-met"
        statusLabel="Minimum met"
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Drink water' });
    expect(bar).toHaveAttribute('aria-valuetext', '1.6 L of 2 L, minimum met');
    expect(bar).toHaveAttribute('data-tone', 'success');
    expect(screen.getByText('1.6 L · min 1.5 L · target 2 L')).toBeInTheDocument();
    expect(screen.getByText('Minimum met').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'success',
    );
  });

  it('adds the sync and risk pills, the week days and the note', () => {
    render(
      <HabitCard
        {...base}
        atRiskLabel="At risk this week"
        note="A freeze kept your streak."
        pendingSyncLabel="Not synced"
        week={{
          days: [
            { label: 'Monday: done', letter: 'M', state: 'done' },
            { label: 'Tuesday: scheduled', letter: 'T', state: 'scheduled' },
          ],
          summary: '1 of 2 this week',
        }}
      />,
    );
    expect(screen.getByText('Not synced').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'info',
    );
    expect(screen.getByText('At risk this week').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'warning',
    );
    expect(screen.getByLabelText('Monday: done')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 this week')).toBeInTheDocument();
    expect(screen.getByText('A freeze kept your streak.')).toBeInTheDocument();
  });

  it('places the actions the product passes', () => {
    render(<HabitCard {...base} actions={<button type="button">250 ml</button>} />);
    expect(screen.getByRole('button', { name: '250 ml' })).toBeInTheDocument();
  });
});
