import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RoutineDayCard, type RoutineDayCardList } from '@/components/molecules/routine-day-card';

const legs: RoutineDayCardList = {
  id: 'legs',
  name: 'Legs',
  habit: 'Go to the gym',
  color: 'green',
  countLabel: '2 of 6',
};

describe('RoutineDayCard', () => {
  it('is a region named by its weekday with a list inside (WCAG 1.3.1)', () => {
    render(<RoutineDayCard day="Monday" emptyLabel="Nothing planned" lists={[legs]} />);
    const card = screen.getByRole('region', { name: 'Monday' });
    expect(within(card).getByRole('heading', { level: 3, name: 'Monday' })).toBeInTheDocument();
    expect(within(card).getAllByRole('listitem')).toHaveLength(1);
    expect(within(card).getByText('Go to the gym')).toBeInTheDocument();
    expect(within(card).getByText('2 of 6')).toBeInTheDocument();
  });

  it('only shows its lists without `onSelect`', () => {
    render(<RoutineDayCard day="Monday" emptyLabel="Nothing planned" lists={[legs]} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('opens a list from the keyboard, named by the list (WCAG 2.1.1) (WCAG 4.1.2)', async () => {
    const onSelect = vi.fn();
    render(
      <RoutineDayCard
        day="Monday"
        emptyLabel="Nothing planned"
        lists={[legs]}
        onSelect={onSelect}
      />,
    );
    await userEvent.tab();
    expect(screen.getByRole('button', { name: /Legs/ })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('legs');
  });

  it('says in words that it is today and what is wrong with a list (WCAG 1.4.1)', () => {
    render(
      <RoutineDayCard
        day="Monday"
        todayLabel="Today"
        emptyLabel="Nothing planned"
        lists={[{ ...legs, note: 'Not in Today' }]}
      />,
    );
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByText('Go to the gym · Not in Today')).toBeInTheDocument();
  });

  it('says that a day has no lists and keeps its action', () => {
    render(
      <RoutineDayCard
        day="Sunday"
        emptyLabel="Nothing planned"
        lists={[]}
        action={<button type="button">Add a list</button>}
      />,
    );
    expect(screen.getByText('Nothing planned')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a list' })).toBeInTheDocument();
  });

  it('is an item of a list of days at the level the page asks for', () => {
    const html = renderToStaticMarkup(
      <ul>
        <RoutineDayCard as="li" headingLevel={2} day="Monday" emptyLabel="-" lists={[]} />
      </ul>,
    );
    expect(html).toContain('<li');
    expect(html).toContain('<h2');
  });
});
