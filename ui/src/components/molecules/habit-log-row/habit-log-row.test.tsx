import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Check, Hourglass, Telescope } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';
import { HabitLogRow, HabitLogRowAction } from '@/components/molecules/habit-log-row';
import type { HabitCardProgress } from '@/components/organisms/habit-card';

const base = {
  color: 'indigo' as const,
  status: 'in-progress' as const,
  statusLabel: 'In progress',
  title: 'Read',
};
const opens = { onTitleClick: () => undefined, titleHint: 'See the detail' };

describe('HabitLogRow', () => {
  it('renders on the server in reading order: title, status, progress, streak, actions (WCAG 1.3.2)', () => {
    const html = renderToStaticMarkup(
      <HabitLogRow
        {...base}
        actions={<button type="button">Log</button>}
        progress={{ summary: '12 of 20 pages' }}
        streak={{ count: 5, label: '5 day streak' }}
      />,
    );
    const order = ['>Read<', 'In progress', '12 of 20 pages', '5 day streak', '>Log<'].map((text) =>
      html.indexOf(text),
    );
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('takes the progress of a HabitCard and shows only its line', () => {
    const progress: HabitCardProgress = {
      max: 20,
      summary: '12 of 20 pages',
      value: 12,
      valueText: '12 of 20 pages, minimum 10',
    };
    render(<HabitLogRow {...base} progress={progress} />);
    expect(screen.getByText('12 of 20 pages')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('opens the detail from its title and answers from its button, with the keyboard (WCAG 2.1.1)', async () => {
    const onTitleClick = vi.fn();
    const onLog = vi.fn();
    render(
      <HabitLogRow
        {...base}
        actions={
          <Button icon={Check} size="sm" onClick={onLog}>
            I did it
          </Button>
        }
        onTitleClick={onTitleClick}
        titleHint="See the detail"
      />,
    );
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Read' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onTitleClick).toHaveBeenCalledOnce();
    expect(onLog).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'I did it' })).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onLog).toHaveBeenCalledOnce();
    expect(onTitleClick).toHaveBeenCalledOnce();
  });

  it('names the title button by the title and describes it with the hint (WCAG 4.1.2)', () => {
    render(<HabitLogRow {...base} {...opens} />);
    const title = screen.getByRole('button', { name: 'Read' });
    expect(title).toHaveAccessibleDescription('See the detail');
    expect(title).toHaveAttribute('aria-haspopup', 'dialog');
  });

  it('links the title to the detail with an address or a router link', () => {
    const { rerender } = render(<HabitLogRow {...base} href="/habits/1" />);
    expect(screen.getByRole('link', { name: 'Read' })).toHaveAttribute('href', '/habits/1');
    // The title fills the router link the product passes empty.
    // eslint-disable-next-line jsx-a11y/anchor-has-content
    rerender(<HabitLogRow {...base} link={<a href="/habits/2" />} />);
    expect(screen.getByRole('link', { name: 'Read' })).toHaveAttribute('href', '/habits/2');
  });

  it('only shows the status: without actions nothing in the row logs', () => {
    render(<HabitLogRow {...base} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeVisible();
  });

  it('says the status, the limit, the risk and the sync wait in words with an icon (WCAG 1.4.1)', () => {
    render(
      <HabitLogRow
        {...base}
        atRiskLabel="At risk this week"
        overLimitLabel="Over the limit"
        pendingSyncLabel="Not synced"
        status="min-met"
        statusLabel="Minimum met"
      />,
    );
    for (const [text, tone] of [
      ['Minimum met', 'success'],
      ['Over the limit', 'danger'],
      ['At risk this week', 'warning'],
      ['Not synced', 'info'],
    ] as const) {
      const pill = screen.getByText(text).closest('[data-tone]');
      expect(pill).toHaveAttribute('data-tone', tone);
      expect(pill?.querySelector('svg')).not.toBeNull();
    }
  });

  it('says once that a habit is over its limit, in the pill of the status (WCAG 1.4.1)', () => {
    render(
      <HabitLogRow
        {...base}
        overLimitLabel="Over the limit"
        status="over-limit"
        statusLabel="You relapsed"
      />,
    );
    const pill = screen.getByText('You relapsed');
    expect(pill).toHaveAttribute('data-tone', 'danger');
    expect(pill.querySelector('svg')).toHaveClass('lucide-ban');
    expect(screen.queryByText('Over the limit')).toBeNull();
  });

  it('explains how the habit is measured from a button right after its title (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const info = { label: 'How Read is measured', content: '20 pages or more' };
    render(<HabitLogRow {...base} kind={{ label: 'Amount', frequency: 'Daily', info }} />);
    expect(screen.queryByText('20 pages or more')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'How Read is measured' }));
    expect(await screen.findByText('20 pages or more')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'How Read is measured' })).toHaveClass(
      'w-(--mk-size-dialog-md)',
    );
  });

  it('keeps the title a button of its own beside the info button (WCAG 2.4.6, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onTitleClick = vi.fn();
    const info = { label: 'How it is measured', content: '20 pages or more' };
    render(
      <HabitLogRow
        {...base}
        kind={{ label: 'Amount', info }}
        onTitleClick={onTitleClick}
        titleHint="See the detail"
      />,
    );
    const title = screen.getByRole('button', { name: base.title });
    const button = screen.getByRole('button', { name: 'How it is measured' });
    expect(title).toHaveAccessibleDescription('See the detail');
    expect(title.closest('[data-part="title"]')).toContainElement(button);
    expect(button.closest('[data-part="kind"], h3')).toBeNull();
    await user.click(title);
    expect(onTitleClick).toHaveBeenCalledOnce();
    await user.click(button);
    expect(onTitleClick).toHaveBeenCalledOnce();
    title.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onTitleClick).toHaveBeenCalledTimes(3);
  });

  it('keeps each button in the column of its variant', () => {
    render(
      <HabitLogRow
        {...base}
        actions={
          <HabitLogRowAction column="primary">
            <button type="button">Log</button>
          </HabitLogRowAction>
        }
      />,
    );
    expect(screen.getByText('Log').parentElement).toHaveClass('@wide:col-start-3');
  });

  it('lines up the goals: no streak, one action and an empty place for a missing part', () => {
    const { container } = render(
      <HabitLogRow
        {...base}
        columns="goal"
        actions={<button type="button">Record</button>}
        progress={{ summary: '90% · 9 of 10', parts: ['90%', '', '9 of 10'] }}
        streak={{ count: 5, label: '5 day streak' }}
      />,
    );
    const progress = container.querySelector('[data-part="progress"]');
    expect(progress?.children).toHaveLength(3);
    expect(progress?.children[1]).toBeEmptyDOMElement();
    // In lines, nothing separates the empty part.
    expect(progress).toHaveTextContent('90% · 9 of 10');
    expect(screen.queryByText('5 day streak')).not.toBeInTheDocument();
    expect(screen.getByText('Record').parentElement).toHaveClass('@wide:col-start-4');
  });

  it('says how close the date of a goal is and what it is for, in words (WCAG 1.4.1)', () => {
    const due = { icon: Hourglass, label: '3 days left', tone: 'danger' as const };
    const { container, rerender } = render(
      <HabitLogRow
        {...base}
        columns="goal"
        kind={{ label: 'Monthly goal', frequency: 'December', due }}
        objective={{ icon: Telescope, label: 'For: Run a marathon' }}
      />,
    );
    expect(screen.getByText('3 days left')).toHaveAttribute('data-tone', 'danger');
    const line = container.querySelector('[data-part="objective"]');
    expect(line).toHaveTextContent('For: Run a marathon');
    expect(line).toHaveClass('text-action-text');
    rerender(<HabitLogRow {...base} />);
    expect(container.querySelector('[data-part="objective"]')).toBeNull();
  });

  it('keeps the first column for the only part of a goal', () => {
    render(<HabitLogRow {...base} columns="goal" progress={{ summary: '90%' }} />);
    expect(screen.getByText('90%')).not.toHaveClass('@wide:col-span-3');
  });

  it('gives the title a 44 px target (WCAG 2.5.8)', () => {
    render(<HabitLogRow {...base} {...opens} />);
    expect(screen.getByRole('button', { name: 'Read' })).toHaveClass('min-h-6', 'before:h-tap');
  });

  it('stacks in lines until its container is wide (WCAG 1.4.10)', () => {
    const { container } = render(<HabitLogRow {...base} className="mt-2" />);
    expect(container.firstElementChild).toHaveClass('@container', 'mt-2');
    expect(container.querySelector('[data-part="layout"]')).toHaveClass(
      'grid',
      'grid-cols-[minmax(0,1fr)_auto]',
    );
  });

  it('keeps every word of the parts of the progress whole', () => {
    const { container } = render(
      <HabitLogRow
        {...base}
        progress={{ summary: '0 of 1', parts: ['0', 'minimum 1', 'target 1'] }}
      />,
    );
    expect(container.querySelector('[data-part="progress"]')).toHaveClass(
      '@wide:grid-cols-[minmax(0,3fr)_minmax(min-content,4fr)_minmax(min-content,4fr)]',
    );
  });

  it('is an item of a list with a divider (WCAG 1.3.1)', () => {
    render(
      <ul>
        <HabitLogRow {...base} as="li" divider />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveClass('not-first:border-t');
  });

  it('leaves the day out and shows the rule, what it feeds, the horizon and the notices (WCAG 1.4.1)', async () => {
    const onOpen = vi.fn();
    render(
      <HabitLogRow
        color="blue"
        feeds={{ label: 'Goal: Sleep better', hint: 'See the goal', onOpen }}
        horizon="Horizon until March 31"
        notices={[
          { label: 'Calendar unlinked', tone: 'warning' },
          { label: 'Changes on Monday', tone: 'info' },
        ]}
        rules={['Minimum 1.5 L', 'Target 2 L']}
        title="Drink water"
      />,
    );
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Minimum 1.5 L · Target 2 L')).toBeVisible();
    expect(screen.getByText('Horizon until March 31')).toBeVisible();
    for (const [text, tone] of [
      ['Calendar unlinked', 'warning'],
      ['Changes on Monday', 'info'],
    ] as const)
      expect(screen.getByText(text).closest('[data-tone]')).toHaveAttribute('data-tone', tone);
    const goal = screen.getByRole('button', { name: 'Goal: Sleep better' });
    expect(goal).toHaveAccessibleDescription('See the goal');
    await userEvent.click(goal);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('says what it feeds in words when there is nothing to open', () => {
    render(<HabitLogRow color="blue" feeds={{ label: 'No goal' }} title="Drink water" />);
    expect(screen.getByText('No goal')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
