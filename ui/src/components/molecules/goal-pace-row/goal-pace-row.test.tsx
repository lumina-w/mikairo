import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GoalPaceRow, type GoalPaceRowProps } from '@/components/molecules/goal-pace-row';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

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

  it('lists the progress and the expected pace as terms and percentages (WCAG 1.3.1)', () => {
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

  it('exposes a progressbar named by the title with the pace marker and the value in words (WCAG 4.1.2)', () => {
    const { container } = render(<GoalPaceRow {...race} />);
    const bar = screen.getByRole('progressbar', { name: 'Run a 10 km race' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar).toHaveAttribute('aria-valuetext', '40%, expected 55%');
    expect(container.querySelector('[data-part="pace"]')).toHaveStyle({ left: '55%' });
  });

  it('marks an active goal behind its pace and fills it in warning, the status in words (WCAG 1.4.1)', () => {
    const { container } = render(<GoalPaceRow {...race} />);
    expect(container.firstElementChild).toHaveAttribute('data-behind', 'true');
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('is not behind up to ten points under its pace', () => {
    const { container } = render(<GoalPaceRow {...race} progress={45} />);
    expect(container.firstElementChild).not.toHaveAttribute('data-behind');
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'action');
  });

  it('is not behind once its minimum is reached', () => {
    const { container } = render(<GoalPaceRow {...race} minimumReached />);
    expect(container.firstElementChild).not.toHaveAttribute('data-behind');
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'action');
  });

  it('keeps the pills and the figures at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    const pairs = [
      ['success-text', 'success-subtle'],
      ['danger-text', 'danger-subtle'],
      ['fg-muted', 'surface-sunken'],
      ['fg', 'surface'],
      ['fg-muted', 'surface'],
      ['fg', 'bg'],
      ['fg-muted', 'bg'],
    ] as const;
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const [text, background] of pairs)
        expect(
          contrastRatio(color[text], color[background]),
          `${text} on ${background} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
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

  it('opens the detail from its title, by pointer and keyboard (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onTitleClick = vi.fn();
    render(<GoalPaceRow {...race} onTitleClick={onTitleClick} titleHint="See the detail" />);
    const title = screen.getByRole('button', { name: 'Run a 10 km race' });
    expect(title).toHaveAttribute('aria-haspopup', 'dialog');
    expect(title).toHaveAccessibleDescription('See the detail');
    await user.click(title);
    await user.keyboard('{Enter}');
    expect(onTitleClick).toHaveBeenCalledTimes(2);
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
