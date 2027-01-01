import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HabitResultRow, type HabitResultRowProps } from '@/components/molecules/habit-result-row';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const labels = {
  met: 'met',
  atTarget: 'at target',
  total: 'Total',
  average: 'Average',
  bestStreak: 'Best streak',
};

const reading: HabitResultRowProps = {
  title: 'Read 20 pages',
  locale: 'en-US',
  unit: 'pages',
  result: 'approved',
  resultLabel: 'Approved',
  compliance: 85.7,
  complianceText: (percent) => `${percent} compliance`,
  metText: (met, due) => `${met} of ${due}`,
  labels,
  figures: { due: 7, met: 6, atTarget: 4, total: 1240, average: 177.1, bestStreak: 5 },
};

describe('HabitResultRow', () => {
  it('renders on the server with its name, result and figures', () => {
    const html = renderToStaticMarkup(<HabitResultRow {...reading} />);
    expect(html).toContain('Read 20 pages');
    expect(html).toContain('Approved');
    expect(html).toContain('data-result="approved"');
    expect(html).not.toContain('<button');
  });

  it('lists the figures as terms and values formatted in the locale (WCAG 1.3.1)', () => {
    const { container } = render(<HabitResultRow {...reading} />);
    const terms = Array.from(container.querySelectorAll('dt'), (term) => term.textContent);
    const values = Array.from(container.querySelectorAll('dd'), (value) => value.textContent);
    expect(terms).toEqual(['Total', 'met', 'at target', 'Average', 'Best streak']);
    expect(values).toEqual(['1,240 pages', '6 of 7', '4', '177.1 pages', '5']);
  });

  it('formats the total and the average with the number format and the locale', () => {
    render(
      <HabitResultRow
        {...reading}
        locale="es-CO"
        unit={undefined}
        numberFormat={{ style: 'unit', unit: 'minute', unitDisplay: 'short' }}
        figures={{ ...reading.figures, total: 1500, average: null }}
      />,
    );
    expect(screen.getByText(/1\.500\s?min/)).toBeInTheDocument();
    expect(screen.queryByText('Average')).not.toBeInTheDocument();
  });

  it('exposes the compliance as a progressbar named by the habit with the value in words (WCAG 4.1.2)', () => {
    render(<HabitResultRow {...reading} />);
    const bar = screen.getByRole('progressbar', { name: 'Read 20 pages' });
    expect(bar).toHaveAttribute('aria-valuenow', '85.7');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuetext', '86% compliance');
    expect(bar).toHaveAttribute('data-tone', 'success');
    expect(screen.getByText('86% compliance')).toBeInTheDocument();
  });

  it.each([
    ['approved_target', 'Approved at target', 'achievement'],
    ['approved', 'Approved', 'success'],
    ['failed', 'Failed', 'danger'],
  ] as const)('shows the %s result in words with a matching bar', (result, label, tone) => {
    const { container } = render(
      <HabitResultRow {...reading} result={result} resultLabel={label} />,
    );
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', tone);
    expect(container.firstElementChild).toHaveAttribute('data-result', result);
  });

  it('keeps a habit under its minimum in warning while the period is open, pill and figure included', () => {
    const { container } = render(
      <HabitResultRow {...reading} result="failed" period="open" resultLabel="In progress" />,
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByText('In progress').closest('.bg-warning-subtle')).not.toBeNull();
    expect(container.querySelector('[data-part="met"]')).toHaveClass('text-warning-text');
  });

  it('keeps the approved colours in an open period', () => {
    render(<HabitResultRow {...reading} period="open" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'success');
  });

  it('marks the minimum on the bar and says it in words (WCAG 1.4.1, 4.1.2)', () => {
    const { container, rerender } = render(<HabitResultRow {...reading} />);
    expect(container.querySelector('[data-part="mark"]')).toBeNull();
    rerender(<HabitResultRow {...reading} minimum={{ text: 'minimum 90%', value: 90 }} />);
    expect(container.querySelector('[data-part="mark"]')).toHaveStyle({ left: '90%' });
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      '86% compliance, minimum 90%',
    );
  });

  it('makes the total the largest figure and gives the met one the colour of the result', () => {
    const { container } = render(<HabitResultRow {...reading} result="failed" />);
    expect(container.querySelector('[data-part="total"]')).toHaveClass('text-style-heading-3');
    expect(container.querySelector('[data-part="met"]')).toHaveClass('text-danger-text');
  });

  it('writes the met over the due occurrences without metText', () => {
    render(<HabitResultRow {...reading} metText={undefined} />);
    expect(screen.getByText('6/7')).toBeInTheDocument();
  });

  it('says the result and the compliance in words, so colour is not the only cue (WCAG 1.4.1)', () => {
    render(<HabitResultRow {...reading} result="failed" resultLabel="Failed" compliance={42.9} />);
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('43% compliance')).toBeInTheDocument();
  });

  it('keeps the pills, the compliance and the figures at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    const pairs = [
      ['reward-text', 'reward-subtle'],
      ['success-text', 'success-subtle'],
      ['danger-text', 'danger-subtle'],
      ['warning-text', 'warning-subtle'],
      ['success-text', 'surface'],
      ['danger-text', 'surface'],
      ['warning-text', 'surface'],
      ['info-text', 'info-subtle'],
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

  it('shows only the name and the result of a habit that is not evaluated', () => {
    const { container } = render(
      <HabitResultRow
        title="Quarterly check-up"
        locale="en-US"
        result="not_evaluated"
        resultLabel="Not evaluated"
      />,
    );
    expect(screen.getByText('Not evaluated')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(container.querySelector('dl')).toBeNull();
  });

  it('says a freeze protected the habit in words', () => {
    render(<HabitResultRow {...reading} protectedByFreeze freezeLabel="Freeze used" />);
    expect(screen.getByText('Freeze used')).toBeInTheDocument();
  });

  it('keeps the compliance inside the bar when it is out of range', () => {
    render(<HabitResultRow {...reading} compliance={140} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('100% compliance')).toBeInTheDocument();
  });

  it('shows the description and the category dot', () => {
    const { container } = render(
      <HabitResultRow {...reading} color="teal" description="Mind · Reading" />,
    );
    expect(screen.getByText('Mind · Reading')).toBeInTheDocument();
    expect(container.querySelector('.bg-category-teal')).not.toBeNull();
  });

  it('has nothing to focus', () => {
    const { container } = render(<HabitResultRow {...reading} />);
    expect(container.querySelector('a, button, input, [tabindex]')).toBeNull();
  });

  it('opens the detail from its title, by pointer and keyboard (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onTitleClick = vi.fn();
    render(<HabitResultRow {...reading} onTitleClick={onTitleClick} titleHint="See the detail" />);
    const title = screen.getByRole('button', { name: 'Read 20 pages' });
    expect(title).toHaveAttribute('aria-haspopup', 'dialog');
    expect(title).toHaveAccessibleDescription('See the detail');
    await user.click(title);
    await user.keyboard('{Enter}');
    expect(onTitleClick).toHaveBeenCalledTimes(2);
  });

  it('renders as a list item with a divider', () => {
    render(
      <ul>
        <HabitResultRow {...reading} as="li" divider />
        <HabitResultRow {...reading} as="li" divider title="Run" />
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveClass('not-first:border-t');
  });
});
