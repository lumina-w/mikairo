import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Briefcase } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  ChipGroup,
  type ChipGroupOption,
  type ChipGroupSize,
} from '@/components/molecules/chip-group';

const options: ChipGroupOption[] = [
  { value: 'work', label: 'Work' },
  { value: 'health', label: 'Health' },
  { value: 'learning', label: 'Learning' },
];
const base = { label: 'Category', options };
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('ChipGroup', () => {
  it('renders on the server as a named group of toggle buttons (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<ChipGroup {...base} />);
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-pressed="false"');
    render(<ChipGroup {...base} />);
    const group = screen.getByRole('group', { name: 'Category' });
    expect(screen.getByText('Category')).toBeVisible();
    expect(group.className).toContain('flex-wrap');
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  it('hides the label on screen and keeps it as the name of the group', () => {
    render(<ChipGroup {...base} labelHidden />);
    expect(screen.getByRole('group', { name: 'Category' })).toBeInTheDocument();
    expect(screen.getByText('Category').className).toContain('sr-only');
  });

  it('moves the selection in single mode and keeps the pressed chip pressed', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ChipGroup {...base} defaultValue="work" onValueChange={onValueChange} />);
    expect(pressed('Work')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Health' }));
    expect(onValueChange).toHaveBeenLastCalledWith('health');
    expect(pressed('Health')).toBe('true');
    expect(pressed('Work')).toBe('false');
    await user.click(screen.getByRole('button', { name: 'Health' }));
    expect(pressed('Health')).toBe('true');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('follows a controlled single value and only reports the change', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<ChipGroup {...base} value="work" onValueChange={onValueChange} />);
    await user.click(screen.getByRole('button', { name: 'Learning' }));
    expect(onValueChange).toHaveBeenCalledWith('learning');
    expect(pressed('Work')).toBe('true');
    rerender(<ChipGroup {...base} value={null} onValueChange={onValueChange} />);
    expect(screen.getAllByRole('button').map((chip) => chip.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
    ]);
  });

  it('toggles each chip in multiple mode, in the order they were pressed', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ChipGroup {...base} selectionMode="multiple" onValueChange={onValueChange} />);
    await user.click(screen.getByRole('button', { name: 'Learning' }));
    await user.click(screen.getByRole('button', { name: 'Work' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['learning', 'work']);
    expect(pressed('Learning')).toBe('true');
    expect(pressed('Work')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Learning' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['work']);
    expect(pressed('Learning')).toBe('false');
  });

  it('follows a controlled multiple value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ChipGroup
        {...base}
        selectionMode="multiple"
        value={['health']}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Work' }));
    expect(onValueChange).toHaveBeenCalledWith(['health', 'work']);
    expect(pressed('Work')).toBe('false');
  });

  it('works from the keyboard: Tab reaches each chip, Space and Enter press it (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(<ChipGroup {...base} selectionMode="multiple" />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Work' })).toHaveFocus();
    await user.keyboard(' ');
    expect(pressed('Work')).toBe('true');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Health' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(pressed('Health')).toBe('true');
  });

  it('presses the all chip while nothing is selected and clears the selection with it', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ChipGroup {...base} allLabel="All" onValueChange={onValueChange} />);
    const all = screen.getAllByRole('button')[0];
    expect(all).toHaveAccessibleName('All');
    expect(pressed('All')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Health' }));
    expect(pressed('All')).toBe('false');
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(pressed('All')).toBe('true');
    expect(pressed('Health')).toBe('false');
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it('clears a multiple selection with the all chip', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ChipGroup
        {...base}
        allLabel="All"
        selectionMode="multiple"
        defaultValue={['work', 'health']}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(pressed('Work')).toBe('false');
  });

  it('blocks the other chips at the maximum, says why politely and frees them again (WCAG 4.1.3)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const message = 'You can pick up to two. Unselect one to change it.';
    render(
      <ChipGroup
        {...base}
        allLabel="All"
        selectionMode="multiple"
        max={2}
        maxMessage={message}
        onValueChange={onValueChange}
      />,
    );
    const live = document.querySelector('[data-part="max-message"]');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toBeEmptyDOMElement();
    await user.click(screen.getByRole('button', { name: 'Work' }));
    await user.click(screen.getByRole('button', { name: 'Health' }));
    const learning = screen.getByRole('button', { name: 'Learning' });
    expect(learning).toHaveAttribute('aria-disabled', 'true');
    expect(learning).toHaveAccessibleDescription(message);
    expect(screen.getByRole('button', { name: 'Work' })).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('button', { name: 'All' })).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('group', { name: 'Category' })).toHaveAccessibleDescription(message);
    await user.click(learning);
    expect(pressed('Learning')).toBe('false');
    expect(onValueChange).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole('button', { name: 'Work' }));
    expect(screen.getByRole('button', { name: 'Learning' })).not.toHaveAttribute('aria-disabled');
    expect(live).toBeEmptyDOMElement();
  });

  it('keeps every chip focusable but inert when disabled, and gives its reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ChipGroup
        {...base}
        allLabel="All"
        disabled
        disabledReason="Connect your calendar first"
        onValueChange={onValueChange}
      />,
    );
    const chips = screen.getAllByRole('button');
    for (const chip of chips) {
      expect(chip).toHaveAttribute('aria-disabled', 'true');
      expect(chip).toHaveAccessibleDescription('Connect your calendar first');
    }
    await user.tab();
    expect(chips[0]).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Health' }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(pressed('Health')).toBe('false');
  });

  it.each<[ChipGroupSize, string]>([
    ['sm', 'h-control-sm'],
    ['md', 'h-control-md'],
  ])('passes the %s size to every chip', (size, height) => {
    render(<ChipGroup {...base} size={size} allLabel="All" />);
    for (const chip of screen.getAllByRole('button')) expect(chip.className).toContain(height);
  });

  it('shows a pressed chip by its check mark and its outline, not by colour alone (WCAG 1.4.1)', () => {
    render(<ChipGroup {...base} outlined defaultValue="health" />);
    const health = screen.getByRole('button', { name: 'Health' });
    expect(health).toHaveAttribute('aria-pressed', 'true');
    expect(health.querySelector('svg')?.getAttribute('class')).toContain('lucide-check');
    expect(health.className).toContain('border-action');
  });

  it('keeps a 44 px hit area on every small chip (WCAG 2.5.8)', () => {
    render(<ChipGroup {...base} allLabel="All" />);
    for (const chip of screen.getAllByRole('button'))
      expect(chip.className).toContain('before:h-tap');
  });

  it('draws the outline, the icons and the category dots of the chips', () => {
    render(
      <ChipGroup
        {...base}
        options={[
          { value: 'work', label: 'Work', icon: Briefcase },
          { value: 'health', label: 'Health', color: 'rose' },
          options[2]!,
        ]}
        outlined
        defaultValue="health"
      />,
    );
    const health = screen.getByRole('button', { name: 'Health' });
    expect(health.className).toContain('border-action');
    const dot = health.querySelector('[data-color="rose"]');
    expect(dot?.className).toContain('bg-category-rose');
    expect(dot).toHaveAttribute('aria-hidden', 'true');
    const work = screen.getByRole('button', { name: 'Work' });
    expect(work.className).not.toContain('border-action');
    expect(work.querySelector('svg')?.getAttribute('class')).toContain('lucide-briefcase');
    expect(work.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(work.querySelector('[data-color]')).toBeNull();
  });

  it('puts its action after the last chip', () => {
    render(<ChipGroup {...base} action={<button type="button">New</button>} />);
    expect(screen.getAllByRole('button').at(-1)).toHaveTextContent('New');
  });

  it('requires a label, the options and a message with the maximum', () => {
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error The label is required.
    expect(<ChipGroup options={options} />).toBeTruthy();
    // @ts-expect-error The options are required.
    expect(<ChipGroup label="Category" />).toBeTruthy();
    // @ts-expect-error A maximum needs its message.
    expect(<ChipGroup {...base} selectionMode="multiple" max={2} />).toBeTruthy();
    // @ts-expect-error A single group has no maximum.
    expect(<ChipGroup {...base} max={2} maxMessage="Too many" />).toBeTruthy();
    // @ts-expect-error A disabled group says why.
    expect(<ChipGroup {...base} disabled />).toBeTruthy();
  });
});
