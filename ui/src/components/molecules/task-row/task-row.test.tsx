import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { MenuItem } from '@/components/molecules/menu';
import { TaskRow } from '@/components/molecules/task-row';

const title = 'Book the first lesson';
const move = (onMove = vi.fn()) => ({
  label: `Move ${title}`,
  instructions: 'Use the up and down arrow keys to move it',
  onMove,
});
const actions = (onSelect = vi.fn()): MenuItem[] => [
  { value: 'edit', label: 'Edit', onSelect },
  { value: 'delete', label: 'Delete', tone: 'danger', onSelect: vi.fn() },
];

describe('TaskRow', () => {
  it('renders on the server with its title as the label of the checkbox (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<TaskRow title={title} />);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain(title);
    expect(html).not.toContain('<time');
  });

  it('starts from `defaultDone` and follows the person', async () => {
    const onDoneChange = vi.fn();
    render(<TaskRow title={title} onDoneChange={onDoneChange} />);
    const checkbox = screen.getByRole('checkbox', { name: title });
    await userEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(onDoneChange).toHaveBeenCalledWith(true);
  });

  it('keeps the state of the product when it owns it', async () => {
    const onDoneChange = vi.fn();
    render(<TaskRow title={title} done={false} onDoneChange={onDoneChange} />);
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(onDoneChange).toHaveBeenCalledWith(true);
  });

  it('says its day and that it is late in words, and describes the checkbox with them (WCAG 1.4.1)', () => {
    render(
      <TaskRow title={title} dateLabel="Due on Feb 14" dateTime="2027-02-14" lateLabel="Late" />,
    );
    expect(screen.getByText('Due on Feb 14')).toHaveAttribute('datetime', '2027-02-14');
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Late Due on Feb 14');
  });

  it('is never late once it is done', () => {
    render(<TaskRow title={title} done lateLabel="Late" dateLabel="Done on Feb 12" />);
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Done on Feb 12');
    expect(screen.getByText(title)).toHaveClass('line-through');
  });

  it('links to what it belongs to with a link 24 px high (WCAG 2.4.4) (WCAG 2.5.8)', () => {
    render(<TaskRow title={title} belongsTo={<a href="/goals/1">Learn the guitar</a>} />);
    const link = screen.getByRole('link', { name: 'Learn the guitar' });
    expect(link).toHaveAttribute('href', '/goals/1');
    expect(link).toHaveClass('min-h-6');
  });

  it('moves with the arrow keys and opens its menu from the keyboard (WCAG 2.1.1)', async () => {
    const onMove = vi.fn();
    const onSelect = vi.fn();
    render(
      <TaskRow
        title={title}
        move={move(onMove)}
        actions={actions(onSelect)}
        actionsLabel={`Actions for ${title}`}
      />,
    );
    screen.getByRole('button', { name: `Move ${title}` }).focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(onMove).toHaveBeenCalledWith('down');
    await userEvent.click(screen.getByRole('button', { name: `Actions for ${title}` }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('moves with one press from its menu, with no dragging (WCAG 2.5.7)', async () => {
    const onUp = vi.fn();
    render(
      <TaskRow
        title={title}
        move={move()}
        actions={[{ value: 'up', label: 'Move up', onSelect: onUp }]}
        actionsLabel="Actions"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Move up' }));
    expect(onUp).toHaveBeenCalledOnce();
  });

  it('read only, loses the handle and the menu and says why (WCAG 4.1.2)', async () => {
    const onDoneChange = vi.fn();
    render(
      <TaskRow
        title={title}
        readOnly
        readOnlyReason="The period is over"
        move={move()}
        actions={actions()}
        actionsLabel="Actions"
        onDoneChange={onDoneChange}
      />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(checkbox);
    expect(onDoneChange).not.toHaveBeenCalled();
  });

  it('disabled, keeps every control in place and inert (WCAG 4.1.2)', async () => {
    const onMove = vi.fn();
    render(
      <TaskRow
        title={title}
        disabled
        disabledReason="Saving the order"
        move={move(onMove)}
        actions={actions()}
        actionsLabel="Actions"
      />,
    );
    for (const button of screen.getAllByRole('button'))
      expect(button).toHaveAttribute('aria-disabled', 'true');
    screen.getByRole('button', { name: `Move ${title}` }).focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('is an item of a list with a divider', () => {
    render(
      <ul>
        <TaskRow as="li" divider title={title} />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveClass('not-first:border-t');
  });

  it('opens a dialog from its title and ticks only from the checkbox (WCAG 2.1.1, 4.1.2)', async () => {
    const onTitleClick = vi.fn();
    const onDoneChange = vi.fn();
    render(
      <TaskRow
        title={title}
        onDoneChange={onDoneChange}
        onTitleClick={onTitleClick}
        titleHint="See the detail"
      />,
    );
    const button = screen.getByRole('button', { name: title });
    expect(button).toHaveAccessibleDescription('See the detail');
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(onTitleClick).toHaveBeenCalledOnce();
    expect(onDoneChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('checkbox', { name: title }));
    expect(onDoneChange).toHaveBeenCalledWith(true);
    expect(onTitleClick).toHaveBeenCalledOnce();
  });

  it('keeps the target of its title off the link under it, 24 px high (WCAG 2.5.8)', () => {
    render(
      <TaskRow
        title={title}
        belongsTo={<a href="/goals/1">Learn the guitar</a>}
        onTitleClick={() => undefined}
        titleHint="See the detail"
      />,
    );
    const button = screen.getByRole('button', { name: title });
    expect(button).toHaveClass('min-h-6');
    expect(button).not.toHaveClass('before:h-tap');
  });

  it('puts the description and the day in the words of the checkbox, with the day at the end', () => {
    render(
      <TaskRow
        title={title}
        description="With the teacher of Ana"
        datePlace="end"
        dateLabel="Due on Feb 14"
      />,
    );
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription(
      'With the teacher of Ana Due on Feb 14',
    );
    expect(screen.getByText('Due on Feb 14').closest('[id]')).toHaveClass('@compact:col-start-2');
  });

  it('keeps the day under the title by default', () => {
    render(<TaskRow title={title} dateLabel="Due on Feb 14" />);
    expect(screen.getByText('Due on Feb 14').closest('[id]')).not.toHaveClass(
      '@compact:col-start-2',
    );
  });

  it('holds only the handle while the order cannot change, and says why (WCAG 4.1.2)', async () => {
    const onMove = vi.fn();
    const onDoneChange = vi.fn();
    render(
      <TaskRow
        title={title}
        move={{ ...move(onMove), disabledReason: 'Remove the filters to move it' }}
        onDoneChange={onDoneChange}
      />,
    );
    const handle = screen.getByRole('button', { name: `Move ${title}` });
    expect(handle).toHaveAttribute('aria-disabled', 'true');
    handle.focus();
    expect(screen.getByText('Remove the filters to move it')).toBeInTheDocument();
    await userEvent.keyboard('{ArrowUp}');
    expect(onMove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('checkbox'));
    expect(onDoneChange).toHaveBeenCalledWith(true);
  });
});
