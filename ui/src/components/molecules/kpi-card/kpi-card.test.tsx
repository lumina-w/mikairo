import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Coins, Flame, Target } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  KpiCard,
  type KpiCardDeltaTone,
  type KpiCardIconTone,
  type KpiCardProps,
} from '@/components/molecules/kpi-card';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const required: KpiCardProps = {
  icon: Target,
  label: 'Overall completion',
  locale: 'en-US',
  value: 0.78,
  numberFormat: { style: 'percent' },
};

describe('KpiCard', () => {
  it('renders on the server with its label and formatted value', () => {
    const html = renderToStaticMarkup(<KpiCard {...required} />);
    expect(html).toContain('Overall completion');
    expect(html).toContain('78%');
  });

  it('reads the label, the value and the delta in that order (WCAG 1.3.2)', () => {
    const { container } = render(
      <KpiCard {...required} delta="+6 pts vs. week 44" deltaTone="improvement" />,
    );
    expect(container.firstElementChild).toHaveTextContent(
      'Overall completion78%+6 pts vs. week 44',
    );
  });

  it('grows with larger text and cuts a long label with an ellipsis (WCAG 1.4.4)', () => {
    render(<KpiCard {...required} />);
    const label = screen.getByText('Overall completion');
    const card = label.closest('[data-variant]') as HTMLElement;
    expect(card.className).not.toMatch(/(^|\s)(h|max-h)-/);
    expect(label).toHaveClass('min-w-0', 'truncate');
  });

  it('formats the value with the locale and the options it gets', () => {
    const spanish = new Intl.NumberFormat('es-CO', { style: 'percent' }).format(0.78);
    const { rerender } = render(<KpiCard {...required} locale="es-CO" />);
    expect(screen.getByText(spanish)).toBeInTheDocument();
    rerender(<KpiCard {...required} locale="en-US" value={1020} numberFormat={undefined} />);
    expect(screen.getByText('1,020')).toBeInTheDocument();
    rerender(
      <KpiCard
        {...required}
        locale="en-US"
        value={6}
        numberFormat={{ style: 'unit', unit: 'day', unitDisplay: 'long' }}
      />,
    );
    expect(screen.getByText('6 days')).toBeInTheDocument();
  });

  it('draws the value in large tabular figures', () => {
    render(<KpiCard {...required} />);
    expect(screen.getByText('78%')).toHaveClass('text-kpi', 'tabular-nums');
  });

  it('keeps the label on one line, cut with an ellipsis', () => {
    render(<KpiCard {...required} label="Habits at risk this week and the last" />);
    expect(screen.getByText('Habits at risk this week and the last')).toHaveClass('truncate');
  });

  it('hides the icon from assistive technology (WCAG 1.1.1)', () => {
    const { container } = render(<KpiCard {...required} />);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('takes no focus: it is text, not a control', async () => {
    const user = userEvent.setup();
    render(<KpiCard {...required} delta="+6 pts" />);
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('explains its figure in a popover its info button opens (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(
      <KpiCard {...required} info={{ label: 'How it is worked out', content: 'Met / due' }} />,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'How it is worked out' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'How it is worked out' })).toHaveTextContent(
      'Met / due',
    );
  });

  it('shows no delta line without a delta', () => {
    const { container } = render(<KpiCard {...required} />);
    expect(container.querySelectorAll('p')).toHaveLength(2);
  });

  it.each<[KpiCardDeltaTone, string]>([
    ['improvement', 'text-success-text'],
    ['neutral', 'text-fg-muted'],
    ['risk', 'text-warning-text'],
  ])('colours the %s delta with %s and keeps its words', (tone, colour) => {
    render(<KpiCard {...required} delta="Self-study and Stretching" deltaTone={tone} />);
    const delta = screen.getByText('Self-study and Stretching');
    expect(delta).toHaveClass(colour);
    expect(delta).toHaveAttribute('data-tone', tone);
  });

  it('says what moved in the words of the delta, so colour is not the only cue (WCAG 1.4.1)', () => {
    render(<KpiCard {...required} delta="+6 pts vs. week 44" deltaTone="improvement" />);
    expect(screen.getByText('+6 pts vs. week 44')).toHaveAttribute('data-tone', 'improvement');
  });

  it('keeps the label, the value and every delta tone at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    const pairs = [
      ['fg', 'surface'],
      ['fg-muted', 'surface'],
      ['success-text', 'surface'],
      ['warning-text', 'surface'],
      ['fg', 'reward-subtle'],
      ['reward-text', 'reward-subtle'],
      ['fg-muted', 'reward-subtle'],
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

  it('gives the delta the neutral tone by default', () => {
    render(<KpiCard {...required} delta="days · Reading" />);
    expect(screen.getByText('days · Reading')).toHaveClass('text-fg-muted');
  });

  it.each<[KpiCardIconTone, string]>([
    ['action', 'text-action-text'],
    ['reward', 'text-reward-text'],
    ['streak', 'text-streak-text'],
    ['warning', 'text-warning-text'],
  ])('colours the %s icon with %s', (tone, colour) => {
    const { container } = render(<KpiCard {...required} icon={Flame} iconTone={tone} />);
    expect(container.querySelector('svg')?.parentElement).toHaveClass(colour);
  });

  it('lets the icon take the colour of the label without an icon tone', () => {
    const { container } = render(<KpiCard {...required} />);
    expect(container.querySelector('svg')?.parentElement?.className).not.toMatch(/text-/);
  });

  it('sits on surface with a border by default', () => {
    const { container } = render(<KpiCard {...required} />);
    const card = container.firstElementChild;
    expect(card).toHaveAttribute('data-variant', 'default');
    expect(card).toHaveClass('bg-surface', 'border-border', 'rounded-card');
    expect(screen.getByText('Overall completion').parentElement).toHaveClass('text-fg-muted');
  });

  it('puts the coins variant on reward-subtle with the label in reward-text', () => {
    const { container } = render(
      <KpiCard
        icon={Coins}
        label="Coins earned"
        locale="en-US"
        value={86}
        numberFormat={{ signDisplay: 'exceptZero' }}
        variant="coins"
        delta="Balance: 120"
      />,
    );
    const card = container.firstElementChild;
    expect(card).toHaveAttribute('data-variant', 'coins');
    expect(card).toHaveClass('bg-reward-subtle', 'border-transparent');
    expect(screen.getByText('Coins earned').parentElement).toHaveClass('text-reward-text');
    expect(screen.getByText('+86')).toBeInTheDocument();
  });

  it('adds layout classes without dropping its own', () => {
    const { container } = render(<KpiCard {...required} className="col-span-2" />);
    expect(container.firstElementChild).toHaveClass('col-span-2', 'rounded-card');
  });

  it('requires the label, the icon, the value and the locale', () => {
    const { icon, label, value } = required;
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error The locale that formats the value is required.
    expect(<KpiCard icon={icon} label={label} value={value} />).toBeTruthy();
    // @ts-expect-error The value is a number, never formatted text.
    expect(<KpiCard {...required} value="78%" />).toBeTruthy();
  });

  it('takes an equal share of a row only when asked', () => {
    const card = (fill: boolean) =>
      render(<KpiCard fill={fill} icon={Flame} label="Streak" locale="en" value={3} />).container
        .firstElementChild;
    expect(card(true)).toHaveClass('flex-1');
    expect(card(false)).not.toHaveClass('flex-1');
  });
});
