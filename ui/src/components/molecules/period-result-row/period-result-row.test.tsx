import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PeriodResultRow } from '@/components/molecules/period-result-row';

describe('PeriodResultRow', () => {
  it('shows the period, the total and the result in words, not by colour alone (WCAG 1.4.1)', () => {
    const { container } = render(
      <PeriodResultRow period="Mon 8 Dec" state="partial" stateLabel="Partial" total="2,100 ml" />,
    );
    expect(screen.getByText('Mon 8 Dec')).toBeInTheDocument();
    expect(screen.getByText('2,100 ml')).toBeInTheDocument();
    expect(screen.getByText('Partial').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'success',
    );
    expect(container.firstElementChild).toHaveAttribute('data-state', 'partial');
  });

  it('adds the compliance of a longer horizon after the total', () => {
    render(
      <PeriodResultRow
        compliance="4 of 5 days · 80 %"
        period="1 to 7 Dec"
        state="approved"
        stateLabel="Approved"
        total="9,800 ml"
      />,
    );
    expect(screen.getByText('9,800 ml · 4 of 5 days · 80 %')).toBeInTheDocument();
  });

  it('marks a period at target in gold and a failed one in danger', () => {
    const { rerender } = render(
      <PeriodResultRow period="p" state="approved_target" stateLabel="At target" total="1" />,
    );
    expect(screen.getByText('At target').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'gold',
    );
    rerender(<PeriodResultRow period="p" state="failed" stateLabel="Failed" total="1" />);
    expect(screen.getByText('Failed').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'danger',
    );
  });

  it('shows the freeze and the streak after the period, the flame named in words (WCAG 1.1.1)', () => {
    render(
      <PeriodResultRow
        freezeLabel="Freeze used"
        locale="en"
        period="Mon 8 Dec"
        protectedByFreeze
        state="failed"
        stateLabel="Failed"
        streak={{ count: 12, label: '12 day streak' }}
        total="0 ml"
      />,
    );
    expect(screen.getByText('Freeze used').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'info',
    );
    expect(screen.getByRole('img', { name: '12 day streak' })).toBeInTheDocument();
  });

  it('renders as a list item in a list (WCAG 1.3.1)', () => {
    render(
      <ul>
        <PeriodResultRow as="li" period="p" state="target" stateLabel="Target" total="1" />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveAttribute('data-state', 'target');
  });

  it('ends with the action the product passes, after the result in the focus order (WCAG 2.4.3)', async () => {
    const onProtect = vi.fn();
    const { container } = render(
      <PeriodResultRow
        action={
          <button type="button" onClick={onProtect}>
            Protect with a freeze
          </button>
        }
        period="Mon 8 Dec"
        state="failed"
        stateLabel="Failed"
        total="600 ml"
      />,
    );
    const action = screen.getByRole('button', {
      name: 'Protect with a freeze',
    });
    expect(container.firstElementChild?.lastElementChild).toHaveAttribute('data-part', 'action');
    await userEvent.tab();
    expect(action).toHaveFocus();
    await userEvent.click(action);
    expect(onProtect).toHaveBeenCalledTimes(1);
  });

  it('leaves the action out when none is passed', () => {
    const { container } = render(
      <PeriodResultRow period="Mon 8 Dec" state="target" stateLabel="Target" total="2,400 ml" />,
    );
    expect(container.querySelector('[data-part="action"]')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('adds the note on its own line under the total, read before the action (WCAG 1.3.2)', () => {
    render(
      <PeriodResultRow
        action={<button type="button">Protect with a freeze</button>}
        note="You can protect it until Wed 10 Dec, 23:59"
        period="Mon 8 Dec"
        state="failed"
        stateLabel="Failed"
        total="600 ml"
      />,
    );
    const note = screen.getByText('You can protect it until Wed 10 Dec, 23:59');
    expect(note).toHaveAttribute('data-part', 'note');
    expect(screen.getByText('600 ml')).not.toHaveTextContent('Wed 10 Dec');
    const button = screen.getByRole('button', { name: 'Protect with a freeze' });
    expect(note.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('leaves the note out when none is passed', () => {
    const { container } = render(
      <PeriodResultRow period="Mon 8 Dec" state="target" stateLabel="Target" total="2,000 ml" />,
    );
    expect(container.querySelector('[data-part="note"]')).toBeNull();
  });
});
