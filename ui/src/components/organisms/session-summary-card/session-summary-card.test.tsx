import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  SessionSummaryCard,
  type SessionSummaryCardProps,
} from '@/components/organisms/session-summary-card';

const base: SessionSummaryCardProps = {
  title: 'Session completed',
  status: 'completed',
  statusLabel: 'Completed',
  locale: 'en-US',
  focusedSeconds: 6030,
  focusedLabel: 'Focus minutes',
  cyclesCompleted: 2,
  cyclesLabel: 'Cycles',
  plan: { done: 3, planned: 5 },
  planLabel: 'Plan',
  planValueText: (done, planned) => `${done} of ${planned} done`,
  noPlanLabel: 'No plan',
  pendingLabel: 'Pending',
  noteLabel: 'Note',
};

describe('SessionSummaryCard', () => {
  it('renders on the server as a section named by its title', () => {
    const html = renderToStaticMarkup(<SessionSummaryCard {...base} />);
    expect(html).toContain('<section');
    expect(html).toContain('Session completed');
  });

  it('is a region named by its title, with the status in words (WCAG 1.3.1, 1.4.1)', () => {
    render(<SessionSummaryCard {...base} description="Running" />);
    const region = screen.getByRole('region', { name: 'Session completed' });
    expect(screen.getByRole('heading', { level: 2, name: 'Session completed' })).toBeVisible();
    expect(within(region).getByText('Completed')).toBeInTheDocument();
    expect(within(region).getByText('Running')).toBeInTheDocument();
    expect(region.firstElementChild).toHaveAttribute('data-status', 'completed');
  });

  it('shows the focused time in whole minutes and the cycles, in the locale', () => {
    const { rerender } = render(
      <SessionSummaryCard {...base} cyclesDetail="Of 4, 50/10" focusedDetail="Pauses left out" />,
    );
    expect(screen.getByText('Focus minutes')).toBeInTheDocument();
    expect(screen.getByText('100 min')).toBeInTheDocument();
    expect(screen.getByText('Cycles')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Of 4, 50/10')).toBeInTheDocument();
    expect(screen.getByText('Pauses left out')).toBeInTheDocument();
    rerender(<SessionSummaryCard {...base} locale="es-CO" focusedSeconds={750_000} />);
    expect(screen.getByText('12.500 min')).toBeInTheDocument();
  });

  it('counts a negative or broken time as zero minutes', () => {
    render(<SessionSummaryCard {...base} focusedSeconds={Number.NaN} cyclesCompleted={-1} />);
    expect(screen.getByText('0 min')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('shows the plan progress as a bar with its value in words (WCAG 1.4.1, 4.1.2)', () => {
    render(<SessionSummaryCard {...base} />);
    const bar = screen.getByRole('progressbar', { name: 'Plan' });
    expect(bar).toHaveAttribute('aria-valuenow', '3');
    expect(bar).toHaveAttribute('aria-valuemax', '5');
    expect(bar).toHaveAttribute('aria-valuetext', '3 of 5 done');
    expect(bar).toHaveAttribute('data-tone', 'action');
    expect(screen.getByText('3 of 5 done')).toBeInTheDocument();
  });

  it('fills the bar in success once every item is done', () => {
    render(<SessionSummaryCard {...base} plan={{ done: 7, planned: 5 }} />);
    const bar = screen.getByRole('progressbar', { name: 'Plan' });
    expect(bar).toHaveAttribute('data-tone', 'success');
    expect(bar).toHaveAttribute('aria-valuenow', '5');
  });

  it('says there was no plan, with no bar', () => {
    const { rerender } = render(<SessionSummaryCard {...base} plan={null} />);
    expect(screen.getByText('No plan')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    rerender(<SessionSummaryCard {...base} plan={{ done: 0, planned: 0 }} />);
    expect(screen.getByText('No plan')).toBeInTheDocument();
  });

  it('lists the items left pending under their heading (WCAG 1.3.1, 2.4.6)', () => {
    render(
      <SessionSummaryCard
        {...base}
        pendingDescription="They move to your next session"
        pendingItems={[
          { id: '1', title: 'Buy running shoes' },
          { id: '2', title: 'Book the physio' },
        ]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Pending' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Buy running shoes', 'Book the physio']);
    expect(screen.getByRole('heading', { level: 3, name: 'Pending' })).toBeInTheDocument();
    expect(screen.getByText('They move to your next session')).toBeInTheDocument();
  });

  it('hides the pending and note sections when there is nothing to show', () => {
    const { container } = render(<SessionSummaryCard {...base} note="   " />);
    expect(container.querySelector('[data-part="pending"]')).toBeNull();
    expect(container.querySelector('[data-part="note"]')).toBeNull();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows the note under its heading, trimmed', () => {
    render(<SessionSummaryCard {...base} note={'  Good focus after lunch.\nShort break.  '} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Note' })).toBeInTheDocument();
    expect(screen.getByText(/Good focus after lunch\./)).toHaveTextContent(
      'Good focus after lunch. Short break.',
    );
  });

  it('marks an interrupted session in words with the neutral pill', () => {
    render(
      <SessionSummaryCard
        {...base}
        status="interrupted"
        statusLabel="Finished early"
        title="Session finished"
      />,
    );
    const region = screen.getByRole('region', { name: 'Session finished' });
    expect(region.firstElementChild).toHaveAttribute('data-status', 'interrupted');
    expect(screen.getByText('Finished early')).toBeInTheDocument();
  });

  it('nests its headings one level down inside a section (WCAG 1.3.1, 2.4.6)', () => {
    render(<SessionSummaryCard {...base} headingLevel={3} note="Good focus" />);
    expect(screen.getByRole('heading', { level: 3, name: 'Session completed' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Note' })).not.toBeInTheDocument();
    expect(screen.getByText('Note')).toBeInTheDocument();
  });

  it('renders the product content and actions, reachable by keyboard', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(
      <SessionSummaryCard
        {...base}
        actions={
          <button type="button" onClick={onBack}>
            Back to Today
          </button>
        }
      >
        <p>Running: 3 h 50 min of 4 h</p>
      </SessionSummaryCard>,
    );
    expect(screen.getByText('Running: 3 h 50 min of 4 h')).toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Back to Today' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('merges a layout class', () => {
    render(<SessionSummaryCard {...base} className="max-w-120" />);
    expect(screen.getByRole('region')).toHaveClass('max-w-120', 'rounded-card');
  });
});
