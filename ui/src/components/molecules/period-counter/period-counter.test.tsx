import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PeriodCounter, type PeriodCounterDay } from '@/components/molecules/period-counter';

const week: PeriodCounterDay[] = [
  { letter: 'M', label: 'Monday, done', state: 'done' },
  { letter: 'T', label: 'Tuesday, not scheduled', state: 'not-scheduled' },
  { letter: 'W', label: 'Wednesday, done', state: 'done' },
  { letter: 'T', label: 'Thursday, not scheduled', state: 'not-scheduled' },
  { letter: 'F', label: 'Friday, scheduled', state: 'scheduled' },
  { letter: 'S', label: 'Saturday, not scheduled', state: 'not-scheduled' },
  { letter: 'S', label: 'Sunday, not scheduled', state: 'not-scheduled' },
];

const weekly = {
  period: 'week',
  days: week,
  done: 2,
  target: 3,
  locale: 'en-US',
  periodLabel: 'this week',
} as const;

const monthly = {
  period: 'month',
  done: 5,
  target: 8,
  locale: 'en-US',
  periodLabel: 'this month',
} as const;

describe('PeriodCounter', () => {
  it('renders on the server with the count in words', () => {
    const html = renderToStaticMarkup(<PeriodCounter {...weekly} />);
    expect(html).toContain('this week');
    expect(html).toContain('<ul');
  });

  it('says the count as done/target and the period words', () => {
    render(<PeriodCounter {...weekly} />);
    expect(screen.getByText('2/3 this week')).toBeInTheDocument();
  });

  it('formats both counts with the locale', () => {
    const format = new Intl.NumberFormat('ar-EG');
    render(<PeriodCounter {...monthly} locale="ar-EG" periodLabel="this month" />);
    expect(
      screen.getByText(`${format.format(5)}/${format.format(8)} this month`),
    ).toBeInTheDocument();
  });

  it('names the week list with the count and each day with its label', () => {
    render(<PeriodCounter {...weekly} />);
    const list = screen.getByRole('list', { name: '2/3 this week' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(7);
    expect(within(list).getByRole('img', { name: 'Monday, done' })).toBeInTheDocument();
    expect(within(list).getByRole('img', { name: 'Friday, scheduled' })).toBeInTheDocument();
  });

  it('draws the week with 36 px day dots in their states', () => {
    render(<PeriodCounter {...weekly} />);
    const dots = screen.getAllByRole('img');
    expect(dots.map((dot) => dot.dataset.state)).toEqual(week.map((day) => day.state));
    for (const dot of dots) expect(dot.className).toMatch(/size-9|size-\(--mk-size-day-dot-lg\)/);
  });

  it('draws a month as one segment per time of the target, the done ones filled', () => {
    const { container } = render(<PeriodCounter {...monthly} />);
    const segments = container.querySelectorAll('[aria-hidden="true"] > span');
    expect(segments).toHaveLength(8);
    expect(container.querySelectorAll('[data-filled]')).toHaveLength(5);
    expect(segments[0]).toHaveClass('bg-success');
    expect(segments[7]).toHaveClass('bg-track');
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText('5/8 this month')).toBeInTheDocument();
  });

  it('hides the month bar from assistive technology, since the count says it', () => {
    const { container } = render(<PeriodCounter {...monthly} />);
    const bar = container.querySelector('[data-filled]')?.parentElement;
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar).toHaveClass('h-(--mk-size-progress-track)');
  });

  it('shows the caption before the count, muted', () => {
    render(<PeriodCounter {...weekly} caption="Weekly · M, W, F" />);
    const caption = screen.getByText('Weekly · M, W, F');
    expect(caption).toHaveClass('text-fg-muted', 'truncate');
    expect(caption.nextElementSibling).toHaveTextContent('2/3 this week');
  });

  it('shows only the count without a caption', () => {
    const { container } = render(<PeriodCounter {...weekly} />);
    expect(container.firstElementChild?.firstElementChild?.children).toHaveLength(1);
  });

  it('starts with nothing done', () => {
    const { container } = render(<PeriodCounter {...monthly} done={0} />);
    expect(container.querySelectorAll('[data-filled]')).toHaveLength(0);
    expect(container.firstElementChild).not.toHaveAttribute('data-met');
    expect(screen.getByText('0/8 this month')).toBeInTheDocument();
  });

  it('marks the target as met and fills every segment', () => {
    const { container } = render(<PeriodCounter {...monthly} done={8} />);
    expect(container.firstElementChild).toHaveAttribute('data-met');
    expect(container.querySelectorAll('[data-filled]')).toHaveLength(8);
  });

  it('keeps the real count past the target, with every segment filled', () => {
    const { container } = render(<PeriodCounter {...monthly} done={10} />);
    expect(container.querySelectorAll('[data-filled]')).toHaveLength(8);
    expect(screen.getByText('10/8 this month')).toBeInTheDocument();
  });

  it('draws one segment for a target under one', () => {
    const { container } = render(<PeriodCounter {...monthly} done={0} target={0} />);
    expect(container.querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(1);
  });

  it('takes no focus: it is a display, not a control', async () => {
    const user = userEvent.setup();
    render(<PeriodCounter {...weekly} />);
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('adds layout classes without dropping its own', () => {
    const { container } = render(<PeriodCounter {...weekly} className="mt-4" />);
    expect(container.firstElementChild).toHaveClass('mt-4', 'flex');
  });
});
