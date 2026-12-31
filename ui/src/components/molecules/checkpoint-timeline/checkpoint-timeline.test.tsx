import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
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

  it('keeps the period, the figures and the pills at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const [text, background] of [
        ['fg', 'surface'],
        ['fg-muted', 'surface'],
        ['fg', 'bg'],
        ['fg-muted', 'bg'],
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
