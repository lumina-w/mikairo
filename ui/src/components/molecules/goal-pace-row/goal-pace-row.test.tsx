import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GoalPaceRow, type GoalPaceRowProps } from '@/components/molecules/goal-pace-row';

const race: GoalPaceRowProps = {
  title: 'Run a 10 km race',
  horizonLabel: 'Monthly goal',
  locale: 'en-US',
  status: 'active',
  statusLabel: 'Active',
  progress: 40,
  expected: 55,
  labels: { progress: 'Progress', expected: 'Expected' },
  progressText: (progress, expected) => `${progress}, expected ${expected}`,
};

describe('GoalPaceRow', () => {
  it('renders on the server with its title, horizon and status', () => {
    const html = renderToStaticMarkup(<GoalPaceRow {...race} />);
    expect(html).toContain('Run a 10 km race');
    expect(html).toContain('Monthly goal');
    expect(html).toContain('data-status="active"');
    expect(html).not.toContain('<button');
  });

  it('lists the progress and the expected pace as terms and percentages', () => {
    const { container } = render(<GoalPaceRow {...race} />);
    const terms = Array.from(container.querySelectorAll('dt'), (term) => term.textContent);
    const values = Array.from(container.querySelectorAll('dd'), (value) => value.textContent);
    expect(terms).toEqual(['Progress', 'Expected']);
    expect(values).toEqual(['40%', '55%']);
  });

  it('formats the percentages in the locale', () => {
    render(<GoalPaceRow {...race} locale="fr-FR" progress={40} />);
    expect(screen.getByText(/40\s%/)).toBeInTheDocument();
  });

  it('exposes a progressbar named by the title with the pace marker and the value in words', () => {
    const { container } = render(<GoalPaceRow {...race} />);
    const bar = screen.getByRole('progressbar', { name: 'Run a 10 km race' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar).toHaveAttribute('aria-valuetext', '40%, expected 55%');
    expect(container.querySelector('[data-part="pace"]')).toHaveStyle({ left: '55%' });
  });

  it('marks an active goal behind its pace and fills it in warning', () => {
    const { container } = render(<GoalPaceRow {...race} />);
    expect(container.firstElementChild).toHaveAttribute('data-behind', 'true');
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'warning');
  });

  it('fills an active goal on its pace in action', () => {
    const { container } = render(<GoalPaceRow {...race} progress={60} />);
    expect(container.firstElementChild).not.toHaveAttribute('data-behind');
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'action');
  });

  it.each([
    ['approved', 'Approved', 'success', false],
    ['failed', 'Failed', 'warning', false],
    ['archived', 'Archived', 'action', true],
    ['rescheduled', 'Rescheduled', 'action', true],
  ] as const)('shows the %s status in words', (status, label, tone, dimmed) => {
    const { container } = render(<GoalPaceRow {...race} status={status} statusLabel={label} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('data-tone', tone);
    expect(bar.hasAttribute('data-disabled')).toBe(dimmed);
    expect(container.firstElementChild).not.toHaveAttribute('data-behind');
  });

  it('keeps the percentages inside the bar when they are out of range', () => {
    const { container } = render(<GoalPaceRow {...race} progress={-5} expected={120} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    expect(container.querySelector('[data-part="pace"]')).toHaveStyle({ left: '100%' });
  });

  it('has nothing to focus', () => {
    const { container } = render(<GoalPaceRow {...race} color="violet" />);
    expect(container.querySelector('a, button, input, [tabindex]')).toBeNull();
    expect(container.querySelector('.bg-category-violet')).not.toBeNull();
  });

  it('renders as a list item with a divider', () => {
    render(
      <ul>
        <GoalPaceRow {...race} as="li" divider />
        <GoalPaceRow {...race} as="li" divider title="Save 2 000" />
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveClass('not-first:border-t');
  });
});
