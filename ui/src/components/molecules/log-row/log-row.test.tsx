import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LogRow } from '@/components/molecules/log-row';

describe('LogRow', () => {
  it('shows the amount, the extra unit and a meta line of when, moment and source in words, the icon hidden (WCAG 1.3.1)', () => {
    const { container } = render(
      <LogRow
        extra="3.2 km"
        moment="Evening"
        source="stopwatch"
        sourceLabel="Stopwatch"
        value="42 min"
        when="Mon 8 Dec, 18:05"
      />,
    );
    expect(screen.getByText(/^42 min/)).toHaveTextContent('42 min · 3.2 km');
    expect(screen.getByText('Mon 8 Dec, 18:05 · Evening · Stopwatch')).toBeInTheDocument();
    const row = container.firstElementChild;
    expect(row).toHaveAttribute('data-source', 'stopwatch');
    expect(row?.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('leaves out what it is not given', () => {
    render(<LogRow source="manual" sourceLabel="Typed in" value="Done" when="Today" />);
    expect(screen.getByText('Today · Typed in')).toBeInTheDocument();
    expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
  });

  it('shows the note on up to two lines', () => {
    render(
      <LogRow
        note="Walked to the office."
        source="manual"
        sourceLabel="Typed in"
        value="1"
        when="Today"
      />,
    );
    expect(screen.getByText('Walked to the office.')).toHaveClass('line-clamp-2');
  });

  it('keeps the actions in view in a narrow column: the text shrinks and the note is cut (WCAG 1.4.10)', () => {
    render(
      <LogRow
        action={<button type="button">Edit</button>}
        note="Walked to the office instead of taking the bus."
        source="manual"
        sourceLabel="Typed in"
        value="6,400 steps"
        when="Sun 7 Dec"
      />,
    );
    expect(screen.getByText('6,400 steps').parentElement).toHaveClass('min-w-0', 'flex-1');
    expect(screen.getByRole('button', { name: 'Edit' }).parentElement).toHaveClass('shrink-0');
    expect(screen.getByText(/Walked to the office/)).toHaveClass('line-clamp-2');
  });

  it('places the actions at the end and renders as a list item in a list', () => {
    render(
      <ul>
        <LogRow
          as="li"
          action={<button type="button">Edit</button>}
          source="manual"
          sourceLabel="Typed in"
          value="1"
          when="Today"
        />
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item.lastElementChild).toContainElement(screen.getByRole('button', { name: 'Edit' }));
  });
});
