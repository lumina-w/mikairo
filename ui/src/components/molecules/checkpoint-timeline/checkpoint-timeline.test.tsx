import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  CheckpointTimeline,
  type CheckpointTimelineItem,
} from '@/components/molecules/checkpoint-timeline';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const quarter: CheckpointTimelineItem = {
  id: 'q1',
  period: 'First quarter',
  expected: '12,000 followers',
  state: 'open',
  stateLabel: 'Open',
};

describe('CheckpointTimeline', () => {
  it('renders on the server', () => {
    const html = renderToStaticMarkup(<CheckpointTimeline label="Checkpoints" items={[quarter]} />);
    expect(html).toContain('First quarter');
    expect(html).toContain('12,000 followers');
  });

  it('is a named ordered list with one item per checkpoint (WCAG 1.3.1)', () => {
    render(
      <CheckpointTimeline
        label="Checkpoints of the year"
        items={[quarter, { ...quarter, id: 'q2', period: 'Second quarter' }]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Checkpoints of the year' });
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  });

  it.each([
    ['locked', 'Locked', 'neutral'],
    ['open', 'Open', 'info'],
    ['reached', 'Reached', 'success'],
    ['missed', 'Missed', 'warning'],
  ] as const)(
    'says the %s state in words, with its icon and tone (WCAG 1.4.1)',
    (state, label, tone) => {
      const { container } = render(
        <CheckpointTimeline
          label="Checkpoints"
          items={[{ ...quarter, state, stateLabel: label }]}
        />,
      );
      expect(screen.getByText(label)).toBeInTheDocument();
      expect(container.querySelector(`[data-tone="${tone}"] svg`)).toBeInTheDocument();
      expect(screen.getByRole('listitem')).toHaveAttribute('data-state', state);
    },
  );

  it('indents a quarter under its half-year', () => {
    render(<CheckpointTimeline label="Checkpoints" items={[{ ...quarter, nested: true }]} />);
    expect(screen.getByRole('listitem')).toHaveClass('ms-6');
  });

  it('shows the note, what hangs from the checkpoint and its actions', () => {
    render(
      <CheckpointTimeline
        label="Checkpoints"
        items={[
          {
            ...quarter,
            note: 'Ended with 12,400',
            children: <p>Publish three videos</p>,
            actions: <button type="button">Plan</button>,
          },
        ]}
      />,
    );
    expect(screen.getByText('Ended with 12,400')).toBeInTheDocument();
    expect(screen.getByText('Publish three videos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Plan' })).toBeInTheDocument();
  });

  it('puts its menu after the state', () => {
    render(
      <CheckpointTimeline
        label="Checkpoints"
        items={[{ ...quarter, menu: <button type="button">More actions</button> }]}
      />,
    );
    const menu = screen.getByRole('button', { name: 'More actions' });
    expect(menu.previousElementSibling).toHaveTextContent('Open');
  });

  describe('by periods', () => {
    const half: CheckpointTimelineItem = {
      id: 'h1',
      level: 'half_year',
      period: 'First half',
      expected: '20,000 followers',
      state: 'open',
      stateLabel: 'Open',
      items: [
        {
          ...quarter,
          items: [{ ...quarter, id: 'jan', level: 'month', period: 'January', expected: '9,000' }],
        },
        {
          ...quarter,
          id: 'q2',
          period: 'Second quarter',
          lockedReason: 'You can plan it from 29 March',
          state: 'locked',
          stateLabel: 'Locked',
          children: <a href="#habit">Publish</a>,
          menu: <button type="button">More actions</button>,
        },
      ],
    };

    it('holds the quarters under the heading of their half-year, and the months in theirs (WCAG 1.3.1)', () => {
      render(<CheckpointTimeline label="Year" items={[half]} headingLevel={4} />);
      expect(screen.getByRole('heading', { level: 4, name: 'First half' })).toBeVisible();
      const quarters = screen.getByRole('list', { name: 'First half' });
      const months = within(quarters).getByRole('list', { name: 'First quarter' });
      expect(within(months).getByRole('listitem')).toHaveTextContent('January');
    });

    it('always shows everything when nothing opens or closes', () => {
      render(<CheckpointTimeline label="Year" items={[half]} />);
      expect(screen.queryByRole('button', { name: 'First quarter' })).not.toBeInTheDocument();
      expect(screen.getByText('January')).toBeVisible();
    });

    it('opens and closes each quarter with a named button that says its state (WCAG 4.1.2)', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      render(
        <CheckpointTimeline
          label="Year"
          items={[half]}
          defaultOpenIds={['q1']}
          onOpenChange={onOpenChange}
        />,
      );
      const first = screen.getByRole('button', { name: 'First quarter' });
      const second = screen.getByRole('button', { name: 'Second quarter' });
      expect(first).toHaveAttribute('aria-expanded', 'true');
      expect(second).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('link', { name: 'Publish' })).not.toBeInTheDocument();
      await user.click(second);
      expect(onOpenChange).toHaveBeenLastCalledWith('q2', true);
      expect(screen.getByRole('link', { name: 'Publish' })).toBeVisible();
      await user.click(first);
      expect(onOpenChange).toHaveBeenLastCalledWith('q1', false);
      expect(screen.getByText('January')).not.toBeVisible();
    });

    it('keeps the amount, the state, the reason and the menu of a closed quarter in sight', () => {
      render(<CheckpointTimeline label="Year" items={[half]} defaultOpenIds={[]} />);
      const closed = screen.getByRole('button', { name: 'Second quarter' }).closest('li');
      expect(closed).toHaveTextContent('12,000 followers');
      expect(screen.getByText('Locked')).toBeVisible();
      expect(screen.getByText('You can plan it from 29 March')).toBeVisible();
      expect(screen.getByRole('button', { name: 'More actions' })).toBeVisible();
    });

    it('follows the product when it owns the state', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      render(
        <CheckpointTimeline label="Year" items={[half]} openIds={[]} onOpenChange={onOpenChange} />,
      );
      const first = screen.getByRole('button', { name: 'First quarter' });
      await user.click(first);
      expect(onOpenChange).toHaveBeenCalledWith('q1', true);
      expect(first).toHaveAttribute('aria-expanded', 'false');
    });

    it('opens with the keyboard and is 44 px high (WCAG 2.5.8)', async () => {
      const user = userEvent.setup();
      render(<CheckpointTimeline label="Year" items={[half]} defaultOpenIds={[]} />);
      await user.tab();
      const first = screen.getByRole('button', { name: 'First quarter' });
      expect(first).toHaveFocus();
      expect(first).toHaveClass('min-h-tap');
      await user.keyboard('{Enter}');
      expect(first).toHaveAttribute('aria-expanded', 'true');
    });

    it('has no button on a quarter with nothing inside', () => {
      render(<CheckpointTimeline label="Year" items={[quarter]} defaultOpenIds={[]} />);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      expect(screen.getByText('First quarter')).toBeVisible();
    });
  });

  it('keeps the period, the figures and the pills at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const [text, background] of [
        ['fg', 'surface'],
        ['fg-muted', 'surface'],
        ['fg', 'bg'],
        ['fg-muted', 'bg'],
        ['fg', 'action-subtle'],
        ['fg-muted', 'action-subtle'],
        ['info-text', 'info-subtle'],
        ['success-text', 'success-subtle'],
        ['warning-text', 'warning-subtle'],
      ] as const)
        expect(
          contrastRatio(color[text], color[background]),
          `${text} on ${background} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
