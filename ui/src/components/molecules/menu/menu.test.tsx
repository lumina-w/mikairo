import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { IconButton } from '@/components/atoms/icon-button';
import { Menu, type MenuItem } from '@/components/molecules/menu';

const build = () => {
  const rename = vi.fn();
  const move = vi.fn();
  const remove = vi.fn();
  const items: MenuItem[] = [
    { value: 'rename', label: 'Rename', icon: Pencil, onSelect: rename },
    {
      value: 'move',
      label: 'Move to stage',
      onSelect: move,
      disabled: true,
      disabledReason: 'You are offline',
    },
    { value: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: remove },
  ];
  return { items, rename, move, remove };
};

const trigger = <IconButton icon={Ellipsis} aria-label="Actions for Buy shoes" />;

describe('Menu', () => {
  it('renders a closed menu button on the server', () => {
    const { items } = build();
    const html = renderToStaticMarkup(
      <Menu label="Actions for Buy shoes" items={items} trigger={trigger} />,
    );
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="menu"');
  });

  it('opens on click with the focus on the first item and names the menu', async () => {
    const user = userEvent.setup();
    const { items } = build();
    render(<Menu label="Actions for Buy shoes" items={items} trigger={trigger} />);
    const button = screen.getByRole('button', { name: 'Actions for Buy shoes' });
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Actions for Buy shoes' });
    expect(button).toHaveAttribute('aria-controls', menu.id);
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus());
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
  });

  it('moves the focus into the menu without scrolling the page', async () => {
    const user = userEvent.setup();
    const { items } = build();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    render(<Menu label="Actions for Buy shoes" items={items} trigger={trigger} />);
    await user.click(screen.getByRole('button', { name: 'Actions for Buy shoes' }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus());
    await user.keyboard('d');
    const menuFocus = focus.mock.contexts
      .map((element, call) => ({ element, options: focus.mock.calls[call]?.[0] }))
      .filter(({ element }) => (element as HTMLElement).getAttribute('role') === 'menuitem');
    expect(menuFocus.length).toBeGreaterThan(0);
    for (const { options } of menuFocus) expect(options).toEqual({ preventScroll: true });
    focus.mockRestore();
  });

  it('moves with the arrow keys, Home, End and the first letter, wrapping around (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const { items } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} />);
    await user.click(screen.getByRole('button', { name: 'Actions for Buy shoes' }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus());
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Move to stage' })).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
    await user.keyboard('m');
    expect(screen.getByRole('menuitem', { name: 'Move to stage' })).toHaveFocus();
  });

  it('opens with the arrow keys on the trigger, on the first or the last item', async () => {
    const user = userEvent.setup();
    const { items } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} />);
    const button = screen.getByRole('button', { name: 'Actions for Buy shoes' });
    button.focus();
    await user.keyboard('{ArrowUp}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(button).toHaveFocus());
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus());
  });

  it('runs an item with Enter, closes and returns the focus to the trigger (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    const { items, rename } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} />);
    const button = screen.getByRole('button', { name: 'Actions for Buy shoes' });
    await user.click(button);
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus());
    await user.keyboard('{Enter}');
    expect(rename).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(button).toHaveFocus());
  });

  it('closes with Tab and returns the focus to the trigger', async () => {
    const user = userEvent.setup();
    const { items } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} />);
    const button = screen.getByRole('button', { name: 'Actions for Buy shoes' });
    await user.click(button);
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus());
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(button).toHaveFocus());
  });

  it('keeps a disabled item focusable, says why and ignores it (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const { items, move } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} />);
    await user.click(screen.getByRole('button', { name: 'Actions for Buy shoes' }));
    const disabled = screen.getByRole('menuitem', { name: 'Move to stage' });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveAccessibleDescription('You are offline');
    await user.keyboard('{ArrowDown}');
    expect(disabled).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(disabled);
    expect(move).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('marks a destructive item in its words and sets it apart with a decorative divider (WCAG 1.3.1, 1.4.1)', async () => {
    const user = userEvent.setup();
    const { items, remove } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} />);
    await user.click(screen.getByRole('button', { name: 'Actions for Buy shoes' }));
    const destructive = screen.getByRole('menuitem', { name: 'Delete' });
    expect(destructive).toHaveAttribute('data-tone', 'danger');
    expect(destructive).toHaveClass('text-danger-text');
    const divider = destructive.previousElementSibling;
    expect(divider).toHaveAttribute('aria-hidden', 'true');
    await user.click(destructive);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('makes every item at least 44 px high and as wide as the panel (WCAG 2.5.8)', async () => {
    const user = userEvent.setup();
    const { items } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} />);
    await user.click(screen.getByRole('button', { name: 'Actions for Buy shoes' }));
    for (const item of screen.getAllByRole('menuitem'))
      expect(item).toHaveClass('min-h-control-md', 'w-full');
  });

  it('follows a controlled open state and reports changes', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { items } = build();
    const { rerender } = render(
      <Menu label="Actions" items={items} trigger={trigger} open onOpenChange={onOpenChange} />,
    );
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    rerender(
      <Menu
        label="Actions"
        items={items}
        trigger={trigger}
        open={false}
        onOpenChange={onOpenChange}
      />,
    );
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('opens from the first render with defaultOpen and leaves the focus alone', () => {
    const { items } = build();
    render(<Menu label="Actions" items={items} trigger={trigger} defaultOpen />);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Rename' })).not.toHaveFocus();
  });

  it('does not open from the arrow keys on a disabled trigger', async () => {
    const user = userEvent.setup();
    const { items } = build();
    render(
      <Menu
        label="Actions"
        items={items}
        trigger={
          <IconButton
            icon={Ellipsis}
            aria-label="Actions for Buy shoes"
            disabled
            disabledReason="You are offline"
          />
        }
      />,
    );
    const button = screen.getByRole('button', { name: 'Actions for Buy shoes' });
    button.focus();
    await user.keyboard('{ArrowDown}');
    await user.click(button);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
