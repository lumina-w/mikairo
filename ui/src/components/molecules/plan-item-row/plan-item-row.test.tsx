import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanItemRow } from '@/components/molecules/plan-item-row';

const move = (onMove = vi.fn()) => ({
  label: 'Move Buy running shoes',
  instructions: 'Use the up and down arrow keys to move it',
  onMove,
});

const remove = (onRemove = vi.fn()) => ({
  label: 'Remove Buy running shoes from the plan',
  onRemove,
});

describe('PlanItemRow', () => {
  it('renders on the server with a checkbox named by its title', () => {
    const html = renderToStaticMarkup(<PlanItemRow title="Buy running shoes" />);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('<label');
    expect(html).toContain('Buy running shoes');
  });

  it('ticks and unticks the item when the product owns the state', async () => {
    const user = userEvent.setup();
    const onDoneChange = vi.fn();
    const { rerender } = render(
      <PlanItemRow title="Buy running shoes" done={false} onDoneChange={onDoneChange} />,
    );
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    await user.click(box);
    expect(onDoneChange).toHaveBeenLastCalledWith(true);
    expect(box).not.toBeChecked();
    rerender(<PlanItemRow title="Buy running shoes" done onDoneChange={onDoneChange} />);
    expect(box).toBeChecked();
    expect(screen.getByText('Buy running shoes')).toHaveClass('line-through');
    await user.click(screen.getByText('Buy running shoes'));
    expect(onDoneChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps its own state when uncontrolled, toggled with Space', async () => {
    const user = userEvent.setup();
    const { container } = render(<PlanItemRow title="Buy running shoes" defaultDone />);
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    expect(box).toBeChecked();
    expect(container.firstElementChild).toHaveAttribute('data-done', 'true');
    box.focus();
    await user.keyboard(' ');
    expect(box).not.toBeChecked();
    expect(container.firstElementChild).not.toHaveAttribute('data-done');
  });

  it('marks an item moved from the previous session, read as the checkbox description', () => {
    const { container } = render(
      <PlanItemRow title="Buy running shoes" moved movedLabel="Moved" />,
    );
    expect(screen.getByText('Moved')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Moved');
    expect(container.firstElementChild).toHaveAttribute('data-moved', 'true');
  });

  it('has no checkbox in the setup variant, only the title', () => {
    const { container } = render(
      <PlanItemRow variant="setup" title="Buy running shoes" defaultDone remove={remove()} />,
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByText('Buy running shoes')).not.toHaveClass('line-through');
    expect(container.firstElementChild).toHaveAttribute('data-variant', 'setup');
    expect(container.firstElementChild).not.toHaveAttribute('data-done');
  });

  it('moves the item with the arrow keys on its handle', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<PlanItemRow title="Buy running shoes" move={move(onMove)} />);
    const handle = screen.getByRole('button', { name: 'Move Buy running shoes' });
    handle.focus();
    await user.keyboard('{ArrowDown}');
    expect(onMove).toHaveBeenLastCalledWith('down');
    await user.keyboard('{ArrowUp}');
    expect(onMove).toHaveBeenLastCalledWith('up');
  });

  it('takes the item out of the plan with its remove button, by click or keyboard', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(<PlanItemRow title="Buy running shoes" remove={remove(onRemove)} />);
    const button = screen.getByRole('button', { name: 'Remove Buy running shoes from the plan' });
    await user.click(button);
    button.focus();
    await user.keyboard('{Enter}');
    expect(onRemove).toHaveBeenCalledTimes(2);
  });

  it('keeps the tab order: handle, checkbox, remove', async () => {
    const user = userEvent.setup();
    render(<PlanItemRow title="Buy running shoes" move={move()} remove={remove()} />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Move Buy running shoes' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox')).toHaveFocus();
    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Remove Buy running shoes from the plan' }),
    ).toHaveFocus();
  });

  it('is read only with its reason: no handle, no remove, an inert checkbox', async () => {
    const user = userEvent.setup();
    const onDoneChange = vi.fn();
    render(
      <PlanItemRow
        title="Buy running shoes"
        done
        readOnly
        readOnlyReason="The session has ended"
        move={move()}
        remove={remove()}
        onDoneChange={onDoneChange}
      />,
    );
    expect(screen.queryByRole('button', { name: /Move|Remove/ })).not.toBeInTheDocument();
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    expect(box).toHaveAttribute('aria-disabled', 'true');
    expect(box).toHaveAccessibleDescription('The session has ended');
    await user.click(box);
    expect(onDoneChange).not.toHaveBeenCalled();
    expect(box).toBeChecked();
  });

  it('renders as a list item with a divider inside a list', () => {
    render(
      <ul>
        <PlanItemRow as="li" divider title="Buy running shoes" />
        <PlanItemRow as="li" divider title="Plan the long run route" />
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveClass('not-first:border-t');
  });

  it('merges a layout class', () => {
    const { container } = render(<PlanItemRow title="Buy running shoes" className="mt-4" />);
    expect(container.firstElementChild).toHaveClass('mt-4', 'min-h-tap');
  });
});
