import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Check, Hourglass, Telescope } from 'lucide-react';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HabitCard } from '@/components/organisms/habit-card';

function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const base = {
  color: 'blue' as const,
  controlLabel: 'Drink water: in progress',
  status: 'in-progress' as const,
  statusLabel: 'In progress',
  title: 'Drink water',
};

describe('HabitCard', () => {
  it('is an article named by its title heading, which links to the habit (WCAG 1.3.1)', () => {
    render(<HabitCard {...base} href="/habits/1" meta="Health · Daily" />);
    expect(screen.getByRole('article', { name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Drink water' })).toHaveAttribute('href', '/habits/1');
    expect(screen.getByText('Health · Daily')).toBeInTheDocument();
  });

  it('explains how the habit is measured from a button right after its title', async () => {
    const user = userEvent.setup();
    const info = { label: 'How Read is measured', content: '20 pages or more' };
    render(<HabitCard {...base} kind={{ label: 'Amount', info }} />);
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
      <HabitCard
        {...base}
        kind={{ label: 'Amount', info }}
        onTitleClick={onTitleClick}
        titleHint="See the detail"
      />,
    );
    const title = screen.getByRole('button', { name: base.title });
    const button = screen.getByRole('button', { name: 'How it is measured' });
    expect(screen.getByRole('article', { name: base.title })).toBeInTheDocument();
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

  it('says in words what kind of habit it is and how often it is due (WCAG 1.4.1)', () => {
    const kind = { label: 'Yes or no', icon: Check, frequency: '3 times a week' };
    const { rerender } = render(<HabitCard {...base} kind={kind} />);
    expect(screen.getByText('Yes or no')).toBeVisible();
    expect(screen.getByText('3 times a week')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<HabitCard {...base} />);
    expect(screen.queryByText('Yes or no')).toBeNull();
  });

  it('says how close the date of a goal is in words, with an icon and a tone (WCAG 1.4.1)', () => {
    const due = { icon: Hourglass, label: '3 days left', tone: 'danger' as const };
    const { container } = render(
      <HabitCard {...base} kind={{ label: 'Monthly goal', frequency: 'December', due }} />,
    );
    const pill = screen.getByText('3 days left');
    expect(pill).toHaveAttribute('data-tone', 'danger');
    expect(pill.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('[data-part="kind"]')).toHaveClass('gap-y-1');
  });

  it('writes what a goal is for on its own line, as text and not as a link', () => {
    const { container, rerender } = render(
      <HabitCard {...base} objective={{ icon: Telescope, label: 'For: Run a marathon' }} />,
    );
    const line = container.querySelector('[data-part="objective"]');
    expect(line).toHaveTextContent('For: Run a marathon');
    expect(line).toHaveClass('text-action-text');
    expect(line).not.toHaveClass('text-fg');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    rerender(<HabitCard {...base} objective={{ label: 'No objective', muted: true }} />);
    expect(container.querySelector('[data-part="objective"]')).toHaveClass('text-fg-muted');
  });

  it('draws neither the date nor the objective of a habit', () => {
    const { container } = render(
      <HabitCard {...base} kind={{ label: 'Yes or no', frequency: 'Daily' }} />,
    );
    const kind = container.querySelector('[data-part="kind"]');
    expect(kind).not.toHaveClass('gap-y-1');
    expect(kind?.querySelector('[data-tone]')).toBeNull();
    expect(container.querySelector('[data-part="objective"]')).toBeNull();
  });

  it('renders the title as the router link it is given', () => {
    render(<HabitCard {...base} link={<RouterLink to="/habits/2" />} />);
    expect(screen.getByRole('link', { name: 'Drink water' })).toHaveAttribute('href', '/habits/2');
  });

  it('shows the status circle as an image named by the status, never a control (WCAG 4.1.2)', () => {
    render(<HabitCard {...base} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Drink water: in progress' })).toBeInTheDocument();
  });

  it('keeps one order for every habit: title, status, progress, week and actions (WCAG 1.3.2)', () => {
    const html = renderToStaticMarkup(
      <HabitCard
        {...base}
        actions={<button type="button">Log</button>}
        note="Last line"
        progress={{ max: 2, summary: '1 of 2 cups', value: 1, valueText: '1 of 2' }}
        week={{ days: [{ label: 'Monday: done', letter: 'M', state: 'done' }], summary: '1 of 7' }}
      />,
    );
    const order = [
      '>Drink water<',
      '>In progress<',
      '1 of 2 cups',
      'Monday: done',
      '>Log<',
      'Last line',
    ].map((text) => html.indexOf(text));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('fills the bar over a limit and lets the product set its tone', () => {
    const progress = { max: 2, summary: '3 of 2', value: 3, valueText: '3 of a limit of 2' };
    const { rerender } = render(<HabitCard {...base} status="missed" progress={progress} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'action');
    rerender(<HabitCard {...base} status="goal-met" progress={{ ...progress, tone: 'action' }} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'action');
  });

  it('tells a habit not done from one over its limit by icon and words, not by colour (WCAG 1.4.1)', () => {
    const icons = () =>
      [...document.querySelectorAll('[role="img"] svg, [data-part="status"] svg')].map((svg) =>
        svg
          .getAttribute('class')
          ?.match(/lucide-(x|ban)/)
          ?.at(0),
      );
    const { rerender } = render(
      <HabitCard {...base} status="missed" statusLabel="You did not do it" />,
    );
    expect(icons()).toEqual(['lucide-x', 'lucide-x']);
    expect(screen.getByText('You did not do it')).toHaveAttribute('data-tone', 'danger');
    rerender(<HabitCard {...base} status="over-limit" statusLabel="You relapsed" />);
    expect(icons()).toEqual(['lucide-ban', 'lucide-ban']);
    expect(screen.getByText('You relapsed')).toHaveAttribute('data-tone', 'danger');
  });

  it('reads the progress value in words and writes the status beside its colour (WCAG 1.4.1, 4.1.2)', () => {
    render(
      <HabitCard
        {...base}
        progress={{
          max: 2000,
          minimum: 1500,
          summary: '1.6 L · min 1.5 L · target 2 L',
          value: 1600,
          valueText: '1.6 L of 2 L, minimum met',
        }}
        status="min-met"
        statusLabel="Minimum met"
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Drink water' });
    expect(bar).toHaveAttribute('aria-valuetext', '1.6 L of 2 L, minimum met');
    expect(bar).toHaveAttribute('data-tone', 'success');
    expect(screen.getByText('1.6 L · min 1.5 L · target 2 L')).toBeInTheDocument();
    expect(screen.getByText('Minimum met').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'success',
    );
  });

  it('writes the sync wait and the risk in words in their pills, with the week days and the note (WCAG 1.4.1)', () => {
    render(
      <HabitCard
        {...base}
        atRiskLabel="At risk this week"
        note="A freeze kept your streak."
        pendingSyncLabel="Not synced"
        week={{
          days: [
            { label: 'Monday: done', letter: 'M', state: 'done' },
            { label: 'Tuesday: scheduled', letter: 'T', state: 'scheduled' },
          ],
          summary: '1 of 2 this week',
        }}
      />,
    );
    expect(screen.getByText('Not synced').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'info',
    );
    expect(screen.getByText('At risk this week').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'warning',
    );
    expect(screen.getByLabelText('Monday: done')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 this week')).toBeInTheDocument();
    expect(screen.getByText('A freeze kept your streak.')).toBeInTheDocument();
  });

  it('places the actions the product passes', () => {
    render(<HabitCard {...base} actions={<button type="button">250 ml</button>} />);
    expect(screen.getByRole('button', { name: '250 ml' })).toBeInTheDocument();
  });

  it('opens a dialog from its title, a button apart from the actions (WCAG 2.1.1, 4.1.2)', async () => {
    const onTitleClick = vi.fn();
    const onLog = vi.fn();
    render(
      <HabitCard
        {...base}
        actions={
          <button type="button" onClick={onLog}>
            Log water
          </button>
        }
        onTitleClick={onTitleClick}
        titleHint="See the detail"
      />,
    );
    const title = screen.getByRole('button', { name: 'Drink water' });
    expect(title).toHaveAccessibleDescription('See the detail');
    expect(title).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.getByRole('article', { name: 'Drink water' })).toBeInTheDocument();
    title.focus();
    await userEvent.keyboard('{Enter}');
    expect(onTitleClick).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Log water' }));
    expect(onLog).toHaveBeenCalledOnce();
    expect(onTitleClick).toHaveBeenCalledOnce();
  });

  it('gives a title that opens a dialog a 44 px target (WCAG 2.5.8)', () => {
    render(<HabitCard {...base} onTitleClick={() => undefined} titleHint="See the detail" />);
    expect(screen.getByRole('button', { name: 'Drink water' })).toHaveClass(
      'min-h-6',
      'before:h-tap',
    );
  });

  it('leaves the day out and shows the rule, what it feeds, the horizon and the notices (WCAG 1.4.1)', async () => {
    const onOpen = vi.fn();
    render(
      <HabitCard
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
    render(<HabitCard color="blue" feeds={{ label: 'No goal' }} title="Drink water" />);
    expect(screen.getByText('No goal')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
