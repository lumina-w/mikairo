import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  SectionMenu,
  type SectionMenuItem,
  type SectionMenuProps,
} from '@/components/molecules/section-menu';

const items: SectionMenuItem[] = [
  { key: 'blocks', label: 'Blocks', progress: '1 of 3' },
  {
    key: 'build',
    label: 'Habits to build',
    progress: '2 of 7',
    items: [
      { key: 'build-health', label: 'Health', progress: '2 of 4' },
      { key: 'build-education', label: 'Education' },
    ],
  },
  { key: 'tasks', label: 'Tasks' },
];

const setup = (props: Partial<SectionMenuProps> = {}) => {
  const onSelect = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <main tabIndex={-1}>
      <SectionMenu label="Go to a section" items={items} onSelect={onSelect} {...props} />
      <p>Page text</p>
      <input aria-label="Amount" />
    </main>,
  );
  return { ...view, onSelect, user };
};
const button = () => screen.getByRole('button', { name: 'Go to a section' });
const panel = () => screen.queryByRole('dialog', { name: 'Go to a section' });

describe('SectionMenu', () => {
  it('renders a closed button on the server, and nothing without sections', () => {
    const html = renderToStaticMarkup(
      <SectionMenu label="Go to a section" items={items} onSelect={vi.fn()} />,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('Habits to build');
    expect(
      renderToStaticMarkup(<SectionMenu label="Go to a section" items={[]} onSelect={vi.fn()} />),
    ).toBe('');
  });

  it('shows at every width, with a panel that scrolls inside the screen', async () => {
    const { user } = setup();
    expect(button().className).not.toMatch(/hidden/);
    await user.click(button());
    expect(panel()!.className).not.toMatch(/max-\w+:hidden/);
    expect(panel()).toHaveClass(
      'overflow-y-auto',
      'max-h-(--radix-popover-content-available-height)',
      'max-w-(--radix-popover-content-available-width)',
    );
  });

  it('is a named button of at least 24 px that says whether the panel is open (WCAG 2.5.8, 4.1.2)', async () => {
    const { user } = setup();
    expect(button()).toHaveClass('size-tap');
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    const trigger = button();
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(panel()).toBeInTheDocument();
  });

  it('lists the sections in order with their progress, and the groups inside theirs (WCAG 1.3.1)', async () => {
    const { user } = setup();
    await user.click(button());
    const entries = within(panel()!).getAllByRole('button');
    expect(entries.map((entry) => entry.textContent)).toEqual([
      'Blocks 1 of 3',
      'Habits to build 2 of 7',
      'Health 2 of 4',
      'Education',
      'Tasks',
    ]);
    const build = screen.getByRole('button', { name: 'Habits to build 2 of 7' }).closest('li')!;
    expect(within(build).getAllByRole('listitem')).toHaveLength(2);
  });

  it('marks the current entry in code and with a bar, not only a colour (WCAG 1.4.1)', async () => {
    const { user } = setup({ current: 'build' });
    await user.click(button());
    const marked = within(panel()!)
      .getAllByRole('button')
      .filter((entry) => entry.hasAttribute('aria-current'));
    expect(marked).toHaveLength(1);
    expect(marked[0]).toHaveTextContent('Habits to build');
    expect(marked[0]).toHaveAttribute('aria-current', 'location');
    expect(marked[0]).toHaveClass('before:w-1');
  });

  it('opens on the first entry and chooses one with the keyboard (WCAG 2.1.1)', async () => {
    const { user, onSelect } = setup();
    button().focus();
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Blocks 1 of 3' })).toHaveFocus(),
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Health 2 of 4' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onSelect).toHaveBeenCalledExactlyOnceWith('build-health'));
    expect(panel()).not.toBeInTheDocument();
  });

  it('leaves the focus where the product moves it after a choice (WCAG 2.4.3)', async () => {
    const onSelect = vi.fn(() => screen.getByRole('main').focus());
    const { user } = setup({ onSelect });
    await user.click(button());
    await user.click(screen.getByRole('button', { name: 'Tasks' }));
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole('main')).toHaveFocus();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('closes with Escape and a press outside, back on the button, choosing nothing (WCAG 2.4.3)', async () => {
    const { user, onSelect } = setup();
    await user.click(button());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(button()).toHaveFocus());
    expect(panel()).not.toBeInTheDocument();
    await user.click(button());
    await user.click(screen.getByText('Page text'));
    expect(panel()).not.toBeInTheDocument();
    await waitFor(() => expect(button()).toHaveFocus());
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('keeps the focus in a field pressed outside', async () => {
    const { user } = setup();
    await user.click(button());
    await user.click(screen.getByRole('textbox', { name: 'Amount' }));
    expect(panel()).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole('textbox', { name: 'Amount' })).toHaveFocus();
  });

  it('lets the product own the open state', async () => {
    const onOpenChange = vi.fn();
    const { user, onSelect } = setup({ open: true, onOpenChange });
    await user.click(screen.getByRole('button', { name: 'Tasks' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(panel()).toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });
});
