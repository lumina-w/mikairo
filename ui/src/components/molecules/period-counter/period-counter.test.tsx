import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PeriodCounter, type PeriodCounterDay } from '@/components/molecules/period-counter';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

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

  it('says the count as done/target and the period words, not by colour alone (WCAG 1.4.1)', () => {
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

  it('names the week list with the count and each day with its label (WCAG 1.1.1, 1.3.1)', () => {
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

  it('hides the month bar from assistive technology, since the count says it (WCAG 1.1.1)', () => {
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

  it('keeps the count and the caption at 4.5:1 on surface and bg, in light and dark (WCAG 1.4.3)', () => {
    render(<PeriodCounter {...weekly} caption="Weekly · M, W, F" />);
    expect(screen.getByText('Weekly · M, W, F')).toHaveClass('text-fg-muted');
    expect(screen.getByText('2/3 this week').closest('.text-fg')).not.toBeNull();
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted'] as const)
        for (const background of ['surface', 'bg'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('fits a 320 px column without scrolling sideways (WCAG 1.4.10)', () => {
    const { container, unmount } = render(<PeriodCounter {...weekly} />);
    const row = screen.getByRole('list');
    const days = within(row).getAllByRole('listitem');
    expect(row).toHaveClass('gap-1.5');
    for (const day of days)
      expect(within(day).getByRole('img')).toHaveClass('size-(--mk-size-day-dot-lg)');
    // Seven 36 px dots and six 6 px gaps: 288 px, inside a 320 px viewport.
    const width = days.length * parseFloat(tokens.size.dayDotLg) + (days.length - 1) * 6;
    expect(width).toBe(288);
    expect(width).toBeLessThanOrEqual(320);
    expect(container.firstElementChild).toHaveClass('min-w-0');
    unmount();
    const month = render(<PeriodCounter {...monthly} />).container;
    expect(month.firstElementChild).toHaveClass('min-w-0');
    const segments = month.querySelectorAll('[aria-hidden="true"] > *');
    expect(segments).toHaveLength(8);
    for (const segment of segments) expect(segment).toHaveClass('flex-1');
  });
});
