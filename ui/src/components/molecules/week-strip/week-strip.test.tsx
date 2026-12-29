import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { type WeekStripDay, WeekStrip } from '@/components/molecules/week-strip';

function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const day = (date: string, due: number, met: number, extra: Partial<WeekStripDay> = {}) => ({
  date,
  due,
  label: `${date}: ${met} of ${due}`,
  letter: 'M',
  met,
  number: date.slice(-2),
  ...extra,
});

describe('WeekStrip', () => {
  it('is a list named by its label, one item per day (WCAG 1.3.1)', () => {
    render(
      <WeekStrip
        days={[day('2026-12-14', 4, 4), day('2026-12-15', 4, 2)]}
        label="This week"
        today="2026-12-15"
      />,
    );
    expect(screen.getByRole('list', { name: 'This week' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('names each day by its label, hides the ring and the figures, and marks today (WCAG 1.1.1)', () => {
    const { container } = render(
      <WeekStrip
        days={[day('2026-12-14', 4, 4), day('2026-12-15', 4, 2), day('2026-12-16', 0, 0)]}
        label="This week"
        today="2026-12-15"
      />,
    );
    expect(screen.getByRole('img', { name: '2026-12-15: 2 of 4' })).toHaveAttribute(
      'aria-current',
      'date',
    );
    const items = container.querySelectorAll('li');
    expect(items[0]!.querySelector('svg')!.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(items[1]!.querySelector('[role="img"] > span')).toHaveAttribute('aria-hidden', 'true');
    expect(items[0]).toHaveAttribute('data-complete');
    expect(items[0]!.querySelector('[data-part="fill"]')).toHaveClass('stroke-success');
    expect(items[1]!.querySelector('[data-part="fill"]')).toHaveClass('stroke-action');
    expect(items[2]!.querySelector('svg')).toBeNull();
  });

  it('makes each day with an address or a router link a link named by its label', () => {
    render(
      <WeekStrip
        days={[
          day('2026-12-14', 1, 1, { href: '/calendar/2026-12-14' }),
          day('2026-12-15', 1, 0, { link: <RouterLink to="/calendar/2026-12-15" /> }),
        ]}
        label="This week"
        today="2026-12-15"
      />,
    );
    expect(screen.getByRole('link', { name: '2026-12-14: 1 of 1' })).toHaveAttribute(
      'href',
      '/calendar/2026-12-14',
    );
    const routed = screen.getByRole('link', { name: '2026-12-15: 0 of 1' });
    expect(routed).toHaveAttribute('href', '/calendar/2026-12-15');
    expect(routed).toHaveAttribute('aria-current', 'date');
  });

  it('keeps only the day number inside a linked day, so its name holds its visible text (WCAG 2.5.3)', () => {
    render(
      <WeekStrip
        days={[
          day('2026-12-09', 3, 1, {
            href: '/calendar/2026-12-09',
            label: 'Wednesday 9: 1 of 3 met',
          }),
        ]}
        label="This week"
        today="2026-12-15"
      />,
    );
    const link = screen.getByRole('link', { name: 'Wednesday 9: 1 of 3 met' });
    expect(link).toHaveTextContent(/^09$/);
    expect(link.closest('li')).toHaveTextContent('M');
  });

  it('keeps every linked day at least 44 px high across its whole column (WCAG 2.5.8)', () => {
    render(
      <WeekStrip
        days={[day('2026-12-14', 1, 1, { href: '/calendar/2026-12-14' })]}
        label="This week"
        today="2026-12-15"
      />,
    );
    expect(screen.getByRole('link', { name: '2026-12-14: 1 of 1' })).toHaveClass(
      'min-h-tap',
      'w-full',
    );
  });

  it('marks the day on screen apart from today, and over it when both are the same', () => {
    const days = [day('2026-12-15', 1, 0), day('2026-12-16', 1, 0)];
    const { rerender } = render(
      <WeekStrip days={days} label="This week" today="2026-12-15" selected="2026-12-16" />,
    );
    const current = (name: string) =>
      screen.getByRole('img', { name }).getAttribute('aria-current');
    expect(current('2026-12-15: 0 of 1')).toBe('date');
    expect(current('2026-12-16: 0 of 1')).toBe('page');
    rerender(<WeekStrip days={days} label="This week" today="2026-12-15" selected="2026-12-15" />);
    expect(current('2026-12-15: 0 of 1')).toBe('page');
    expect(current('2026-12-16: 0 of 1')).toBeNull();
  });
});
