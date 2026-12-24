import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { HabitRow } from '@/components/molecules/habit-row';

function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

describe('HabitRow', () => {
  it('is one link to the habit named by its title, rule, kind and streak (WCAG 2.4.4)', () => {
    render(
      <HabitRow
        color="blue"
        description="Water · 2 L a day · Daily"
        href="/habits/1"
        kind="build"
        kindLabel="Build"
        locale="en"
        streak={{ count: 14, label: '14 day streak' }}
        title="Drink water"
      />,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/habits/1');
    expect(link).toHaveAccessibleName(/Drink water/);
    expect(link).toHaveTextContent('Water · 2 L a day · Daily');
    expect(screen.getByText('Build').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'success',
    );
    expect(screen.getByRole('img', { name: '14 day streak' })).toBeInTheDocument();
  });

  it('marks a habit to quit in the warning tone', () => {
    render(
      <HabitRow color="violet" href="#" kind="quit" kindLabel="Quit" title="Less scrolling" />,
    );
    expect(screen.getByText('Quit').closest('[data-tone]')).toHaveAttribute('data-tone', 'warning');
  });

  it('says an archived habit is archived and keeps its frozen streak (R8)', () => {
    const { container } = render(
      <HabitRow
        archived
        archivedLabel="Archived"
        color="blue"
        href="#"
        kind="build"
        kindLabel="Build"
        locale="en"
        streak={{ count: 23, label: '23 day streak, frozen while archived' }}
        title="Morning run"
      />,
    );
    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('data-archived');
    expect(
      screen.getByRole('img', { name: '23 day streak, frozen while archived' }),
    ).toBeInTheDocument();
  });

  it('names the streak flame with its label (WCAG 1.1.1)', () => {
    render(
      <HabitRow
        color="indigo"
        href="#"
        kind="build"
        kindLabel="Build"
        locale="en"
        streak={{ count: 6, label: '6 week streak', unit: 'weeks' }}
        title="Read a chapter"
      />,
    );
    expect(screen.getByRole('img', { name: '6 week streak' })).toBeInTheDocument();
  });

  it('says the kind and the archived state in words, so colour is not the only cue (WCAG 1.4.1)', () => {
    render(
      <HabitRow
        archived
        archivedLabel="Archived"
        color="violet"
        href="#"
        kind="quit"
        kindLabel="Quit"
        title="Less scrolling"
      />,
    );
    expect(screen.getByRole('link')).toHaveTextContent(/Quit/);
    expect(screen.getByRole('link')).toHaveTextContent(/Archived/);
  });

  it('makes the whole row a target at least 44 px high (WCAG 2.5.8)', () => {
    render(<HabitRow color="blue" href="#" kind="build" kindLabel="Build" title="Drink water" />);
    expect(screen.getByRole('link')).toHaveClass('min-h-tap', 'w-full');
  });

  it('renders as the router link it is given, inside a list item', () => {
    render(
      <ul>
        <HabitRow as="li" asChild color="blue" kind="build" kindLabel="Build" title="Drink water">
          <RouterLink to="/habits/1" />
        </HabitRow>
      </ul>,
    );
    expect(screen.getByRole('listitem')).toContainElement(screen.getByRole('link'));
    expect(screen.getByRole('link')).toHaveAttribute('href', '/habits/1');
  });
});
