import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
} from '@/components/molecules/period-navigator';

const base = {
  'aria-label': 'Week',
  label: 'Week 46',
  previousLabel: 'Previous week',
  nextLabel: 'Next week',
  onPrevious: () => undefined,
  onNext: () => undefined,
};

/** The current button only away from the current period, typed so both texts come together. */
function currentProps(offset: number, onCurrent: () => void): PeriodNavigatorCurrentProps {
  return offset === 0 ? {} : { currentLabel: 'Go to this week', onCurrent };
}

describe('PeriodNavigator', () => {
  it('renders on the server a named group with both buttons and the label (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<PeriodNavigator {...base} description="Nov 9 to 15" />);
    expect(html).toContain('role="group"');
    render(<PeriodNavigator {...base} description="Nov 9 to 15" />);
    const group = screen.getByRole('group', { name: 'Week' });
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Previous week',
      'Next week',
    ]);
    expect(group).toHaveTextContent('Week 46Nov 9 to 15');
  });

  it('announces the label politely as one block (WCAG 4.1.3)', () => {
    render(<PeriodNavigator {...base} description="Nov 9 to 15" />);
    const live = screen.getByText('Week 46').parentElement;
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveAttribute('aria-atomic', 'true');
    expect(live).toHaveTextContent('Week 46Nov 9 to 15');
  });

  it('leaves the description out when there is none', () => {
    render(<PeriodNavigator {...base} />);
    expect(screen.getByText('Week 46').parentElement?.children).toHaveLength(1);
  });

  it('moves back and forward from the keyboard and the pointer (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    render(<PeriodNavigator {...base} onPrevious={onPrevious} onNext={onNext} />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Previous week' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onPrevious).toHaveBeenCalledTimes(1);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next week' })).toHaveFocus();
    await user.keyboard(' ');
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(onNext).toHaveBeenCalledTimes(2);
  });

  it('keeps a disabled edge focusable, says why and ignores it (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    render(
      <PeriodNavigator
        {...base}
        onPrevious={onPrevious}
        onNext={onNext}
        previousDisabledReason="Your history starts this week"
        nextDisabledReason="Goals can be set up to next week"
      />,
    );
    const previous = screen.getByRole('button', { name: 'Previous week' });
    const next = screen.getByRole('button', { name: 'Next week' });
    expect(previous).toHaveAttribute('aria-disabled', 'true');
    expect(next).toHaveAttribute('aria-disabled', 'true');
    await user.tab();
    expect(previous).toHaveFocus();
    expect(previous).toHaveAccessibleDescription('Your history starts this week');
    await user.keyboard('{Enter}');
    await user.click(next);
    expect(onPrevious).not.toHaveBeenCalled();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('marks an edge with something unread by a dot that describes its button (WCAG 4.1.2)', () => {
    const { container } = render(
      <PeriodNavigator {...base} previousUnreadLabel="Unread reports" />,
    );
    const previous = screen.getByRole('button', { name: 'Previous week' });
    expect(previous).toHaveAccessibleDescription('Unread reports');
    expect(screen.getByRole('button', { name: 'Next week' })).not.toHaveAttribute(
      'aria-describedby',
    );
    const dots = container.querySelectorAll('[data-part="dot"]');
    expect(dots).toHaveLength(1);
    const description = document.getElementById(previous.getAttribute('aria-describedby') ?? '');
    expect(description).toHaveAttribute('aria-hidden', 'true');
    expect(description).toContainElement(dots[0] as HTMLElement);
  });

  it('leaves the dot out on a disabled edge', () => {
    const { container } = render(
      <PeriodNavigator
        {...base}
        nextUnreadLabel="Unread reports"
        nextDisabledReason="Reports start when a week closes"
      />,
    );
    expect(container.querySelector('[data-part="dot"]')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next week' })).toHaveAccessibleDescription(
      'Reports start when a week closes',
    );
  });

  it('shows the current button only when given and calls it', async () => {
    const user = userEvent.setup();
    const onCurrent = vi.fn();
    const { rerender } = render(<PeriodNavigator {...base} />);
    expect(screen.queryByRole('button', { name: 'Go to this week' })).not.toBeInTheDocument();
    rerender(<PeriodNavigator {...base} currentLabel="Go to this week" onCurrent={onCurrent} />);
    await user.click(screen.getByRole('button', { name: 'Go to this week' }));
    expect(onCurrent).toHaveBeenCalledTimes(1);
  });

  it('gives the focus to the previous button when the current button goes away (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [offset, setOffset] = useState(-2);
      return (
        <PeriodNavigator
          {...base}
          label={`Week ${46 + offset}`}
          onPrevious={() => setOffset((value) => value - 1)}
          onNext={() => setOffset((value) => value + 1)}
          {...currentProps(offset, () => setOffset(0))}
        />
      );
    }
    render(<Controlled />);
    expect(screen.getByText('Week 44')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go to this week' }));
    expect(screen.getByText('Week 46')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Go to this week' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous week' })).toHaveFocus();
  });

  it('leaves the focus alone when the current period is reached with the next button', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [offset, setOffset] = useState(-1);
      return (
        <PeriodNavigator
          {...base}
          label={`Week ${46 + offset}`}
          onPrevious={() => setOffset((value) => value - 1)}
          onNext={() => setOffset((value) => value + 1)}
          {...currentProps(offset, () => setOffset(0))}
        />
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByText('Week 46')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next week' })).toHaveFocus();
  });

  it('gives the chevrons a 44 px target and the current button a 44 px hit area (WCAG 2.5.8)', () => {
    render(
      <PeriodNavigator {...base} currentLabel="Go to this week" onCurrent={() => undefined} />,
    );
    for (const name of ['Previous week', 'Next week'])
      expect(screen.getByRole('button', { name })).toHaveClass('size-tap');
    expect(screen.getByRole('button', { name: 'Go to this week' })).toHaveClass('before:h-tap');
  });
});
