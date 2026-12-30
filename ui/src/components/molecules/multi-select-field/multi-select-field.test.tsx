import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  MultiSelectField,
  type MultiSelectFieldOption,
  type MultiSelectFieldProps,
} from '@/components/molecules/multi-select-field';
import { Dialog } from '@/components/organisms/dialog/dialog';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const areas: MultiSelectFieldOption[] = [
  { value: 'health', label: 'Health', color: 'green' },
  { value: 'work', label: 'Work', color: 'indigo' },
  { value: 'money', label: 'Money', disabled: true, disabledReason: 'Not available yet' },
  { value: 'home', label: 'Home', color: 'cyan' },
];

function renderAreas(props: Partial<MultiSelectFieldProps> = {}) {
  const onValueChange = vi.fn();
  render(
    <MultiSelectField
      allLabel="All"
      label="Area"
      options={areas}
      onValueChange={onValueChange}
      {...(props as object)}
    />,
  );
  return { combobox: screen.getByRole('combobox', { name: 'Area' }), onValueChange };
}

const option = (name: string | RegExp) => screen.getByRole('option', { name });
const activeOption = (combobox: HTMLElement) =>
  document.getElementById(combobox.getAttribute('aria-activedescendant') ?? '');

describe('MultiSelectField', () => {
  it('names the combobox with its label and reads all while nothing is chosen (WCAG 3.3.2, 4.1.2)', () => {
    const { combobox } = renderAreas();
    expect(combobox).toHaveAttribute('aria-haspopup', 'listbox');
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    expect(combobox).toHaveTextContent('All');
  });

  it('opens a multiselectable list named by its label, with the all row chosen (WCAG 1.3.1, 4.1.2)', async () => {
    const { combobox } = renderAreas();
    await userEvent.click(combobox);
    const listbox = screen.getByRole('listbox', { name: 'Area' });
    expect(listbox).toHaveAttribute('aria-multiselectable', 'true');
    expect(combobox).toHaveAttribute('aria-controls', listbox.id);
    expect(within(listbox).getAllByRole('option')).toHaveLength(5);
    expect(option('All')).toHaveAttribute('aria-selected', 'true');
  });

  it('toggles several options with a click and stays open', async () => {
    const { combobox, onValueChange } = renderAreas();
    await userEvent.click(combobox);
    await userEvent.click(option('Work'));
    expect(onValueChange).toHaveBeenLastCalledWith(['work']);
    await userEvent.click(option('Health'));
    expect(onValueChange).toHaveBeenLastCalledWith(['work', 'health']);
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    expect(combobox).toHaveFocus();
    expect(option('All')).toHaveAttribute('aria-selected', 'false');
    await userEvent.click(option('Work'));
    expect(onValueChange).toHaveBeenLastCalledWith(['health']);
    await userEvent.click(option(/Money/));
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });

  it('clears every choice with the all row', async () => {
    const { combobox, onValueChange } = renderAreas({ defaultValue: ['health', 'work'] });
    await userEvent.click(combobox);
    await userEvent.click(option('All'));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(combobox).toHaveTextContent('All');
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the label of one choice with its colour, and the labels or the count of several', () => {
    const { rerender } = render(
      <MultiSelectField allLabel="All" label="Area" options={areas} value={['work']} />,
    );
    const combobox = screen.getByRole('combobox', { name: 'Area' });
    expect(combobox).toHaveTextContent('Work');
    expect(combobox.querySelector('[data-color=indigo]')).not.toBeNull();
    rerender(
      <MultiSelectField allLabel="All" label="Area" options={areas} value={['work', 'health']} />,
    );
    expect(combobox).toHaveTextContent('Health, Work');
    expect(combobox.querySelector('[data-color]')).toBeNull();
    rerender(
      <MultiSelectField
        allLabel="All"
        countLabel={(count) => `${count} areas`}
        label="Area"
        options={areas}
        value={['work', 'health']}
      />,
    );
    expect(combobox).toHaveTextContent('2 areas');
  });

  it('follows a controlled value and only reports the change', async () => {
    const { combobox, onValueChange } = renderAreas({ value: ['work'] });
    await userEvent.click(combobox);
    await userEvent.click(option('Home'));
    expect(onValueChange).toHaveBeenLastCalledWith(['work', 'home']);
    expect(option('Home')).toHaveAttribute('aria-selected', 'false');
  });

  it.each(['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}'])(
    'opens with %s on the first choice',
    async (key) => {
      const { combobox } = renderAreas({ defaultValue: ['work'] });
      combobox.focus();
      await userEvent.keyboard(key);
      expect(combobox).toHaveAttribute('aria-expanded', 'true');
      expect(activeOption(combobox)).toBe(option('Work'));
    },
  );

  it('moves with the arrows, Home and End and toggles with Enter and Space, still open (WCAG 2.1.1)', async () => {
    const { combobox, onValueChange } = renderAreas();
    combobox.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(['health']);
    await userEvent.keyboard('{ArrowDown} ');
    expect(onValueChange).toHaveBeenLastCalledWith(['health', 'work']);
    await userEvent.keyboard('{ArrowDown}');
    expect(activeOption(combobox)).toBe(option(/Money/));
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenCalledTimes(2);
    await userEvent.keyboard('{End}');
    expect(activeOption(combobox)).toBe(option('Home'));
    await userEvent.keyboard('{Home}');
    expect(activeOption(combobox)).toBe(option('All'));
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    expect(combobox).toHaveFocus();
  });

  it('opens on the last option with End and moves by ten with PageUp and PageDown', async () => {
    const { combobox } = renderAreas();
    combobox.focus();
    await userEvent.keyboard('{End}');
    expect(activeOption(combobox)).toBe(option('Home'));
    await userEvent.keyboard('{PageUp}');
    expect(activeOption(combobox)).toBe(option('All'));
    await userEvent.keyboard('{PageDown}');
    expect(activeOption(combobox)).toBe(option('Home'));
  });

  it('types ahead to the next option that starts with the typed letters', async () => {
    const { combobox } = renderAreas();
    combobox.focus();
    await userEvent.keyboard('h');
    expect(activeOption(combobox)).toBe(option('Health'));
    await userEvent.keyboard('o');
    expect(activeOption(combobox)).toBe(option('Home'));
  });

  it('closes with Tab without choosing', async () => {
    const { combobox, onValueChange } = renderAreas();
    combobox.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.tab();
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('closes only its list with Escape inside a dialog and keeps the focus (WCAG 2.4.3)', async () => {
    const onClose = vi.fn();
    render(
      <Dialog open title="Filters" closeLabel="Close" onClose={onClose}>
        <MultiSelectField allLabel="All" label="Area" options={areas} />
      </Dialog>,
    );
    const combobox = screen.getByRole('combobox', { name: 'Area' });
    await userEvent.click(combobox);
    // The list renders outside the dialog, so the dialog's overflow never clips it.
    expect(document.querySelector('[role=dialog][data-size]')).not.toContainElement(
      screen.getByRole('listbox'),
    );
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(combobox).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays focusable but closed when disabled, and says why', async () => {
    const { combobox } = renderAreas({ disabled: true, disabledReason: 'Choose a type first' });
    expect(combobox).toHaveAttribute('aria-disabled', 'true');
    await userEvent.tab();
    expect(combobox).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.click(combobox);
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    expect(combobox).toHaveAccessibleDescription('Choose a type first');
  });

  it('opens on mount without taking the focus', () => {
    renderAreas({ defaultOpen: true });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it('marks the chosen options with a check, not by colour alone (WCAG 1.4.1)', async () => {
    const { combobox } = renderAreas({ defaultValue: ['work'] });
    await userEvent.click(combobox);
    expect(option('Work').querySelector('svg')).not.toBeNull();
    expect(option('Health').querySelector('svg')).toBeNull();
  });

  it('keeps the control and every option at least 44 px high (WCAG 2.5.8)', async () => {
    const { combobox } = renderAreas();
    expect(combobox).toHaveClass('h-control-md');
    await userEvent.click(combobox);
    for (const row of screen.getAllByRole('option'))
      expect(row).toHaveClass('min-h-(--mk-size-control-md)');
  });

  it('keeps its text at 4.5:1 in light and dark (WCAG 1.4.3)', () => {
    expect(renderAreas().combobox).toHaveClass('text-fg', 'bg-surface');
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const background of ['surface', 'surface-elevated', 'action-subtle'] as const)
        expect(
          contrastRatio(color.fg, color[background]),
          `fg on ${background} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('takes the focus with Tab and keeps the shared 2 px action outline (WCAG 2.4.7)', async () => {
    const { combobox } = renderAreas();
    await userEvent.tab();
    expect(combobox).toHaveFocus();
    expect(combobox).toHaveClass(
      'focus-visible:outline-(length:--mk-border-width-focus)',
      'focus-visible:outline-action',
    );
  });
});
