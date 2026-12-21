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
  it('is one link to the habit named by its title, rule, kind and streak', () => {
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

  it('says an archived habit is archived', () => {
    const { container } = render(
      <HabitRow
        archived
        archivedLabel="Archived"
        color="blue"
        href="#"
        kind="build"
        kindLabel="Build"
        title="Morning run"
      />,
    );
    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('data-archived');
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
