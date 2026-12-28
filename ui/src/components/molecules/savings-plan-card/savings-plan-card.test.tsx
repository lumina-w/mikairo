import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  SavingsPlanCard,
  type SavingsPlanCardProps,
  type SavingsPlanCardState,
} from '@/components/molecules/savings-plan-card';

const base: SavingsPlanCardProps = {
  name: 'Guitar',
  figure: '$400,000 of $2,400,000',
  progress: 17,
  contribution: 'This month: $200,000',
  note: 'At this pace, ready on 15 December',
  state: 'on_time',
  stateLabel: 'On time',
  link: <a href="#plan">Guitar</a>,
};

describe('SavingsPlanCard', () => {
  it('names the plan in a heading with the link that opens it (WCAG 1.3.1) (WCAG 2.4.4)', () => {
    render(<SavingsPlanCard {...base} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Guitar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Guitar' })).toHaveAttribute('href', '#plan');
    expect(screen.getByText('This month: $200,000')).toBeInTheDocument();
    expect(screen.getByText('At this pace, ready on 15 December')).toBeInTheDocument();
  });

  it('reads the bar with the amounts, not with a bare number (WCAG 4.1.2)', () => {
    render(<SavingsPlanCard {...base} />);
    const bar = screen.getByRole('progressbar', { name: 'Guitar' });
    expect(bar).toHaveAttribute('aria-valuetext', '$400,000 of $2,400,000');
    expect(bar).toHaveAttribute('aria-valuenow', '17');
  });

  it('keeps the bar in its track', () => {
    render(<SavingsPlanCard {...base} progress={140} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it.each<[SavingsPlanCardState, string, string]>([
    ['ahead', 'success', 'success'],
    ['behind', 'warning', 'warning'],
    ['complete', 'success', 'success'],
    ['not_started', 'neutral', 'action'],
    ['on_time', 'info', 'action'],
    ['overdue', 'warning', 'warning'],
  ])('gives %s its tone', (state, pill, bar) => {
    render(<SavingsPlanCard {...base} state={state} stateLabel="In words" />);
    expect(screen.getByText('In words')).toHaveAttribute('data-tone', pill);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', bar);
  });

  it('says how it goes in words, never only by colour (WCAG 1.4.1)', () => {
    render(<SavingsPlanCard {...base} state="behind" stateLabel="$200,000 behind" />);
    expect(screen.getByText('$200,000 behind')).toBeInTheDocument();
  });

  it('runs its action from the keyboard after the link (WCAG 2.1.1)', async () => {
    const onClick = vi.fn();
    render(
      <SavingsPlanCard
        {...base}
        action={
          <button type="button" onClick={onClick}>
            Contribute
          </button>
        }
      />,
    );
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Guitar' })).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('is an item of a list at the level the page asks for', () => {
    const html = renderToStaticMarkup(
      <ul>
        <SavingsPlanCard {...base} as="li" headingLevel={2} />
      </ul>,
    );
    expect(html).toContain('<li');
    expect(html).toContain('<h2');
  });
});
