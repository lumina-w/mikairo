import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  it('opens a list exactly as wide as the control', async () => {
    const { combobox } = renderAreas();
    await userEvent.click(combobox);
    const panel = screen.getByRole('dialog', { name: 'Area' });
    expect(panel).toHaveClass('w-(--radix-popover-trigger-width)');
    expect(panel).not.toHaveClass('w-max');
    expect(panel).not.toHaveClass('min-w-0');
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

describe('MultiSelectField with a search', () => {
  const habits: MultiSelectFieldOption[] = [
    { value: 'water', label: 'Tomar agua' },
    { value: 'read', label: 'Leer' },
    { value: 'stretch', label: 'Estiramiento rápido' },
    { value: 'old', label: 'Correr', disabled: true, disabledReason: 'Archived' },
  ];

  function renderSearch(props: Partial<MultiSelectFieldProps> = {}) {
    const onValueChange = vi.fn();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <MultiSelectField
          searchable
          label="Habits"
          options={habits}
          searchLabels={{
            chosen: 'Chosen habits',
            empty: 'No habit matches',
            placeholder: 'Search a habit',
            remove: (label) => `Remove ${label}`,
            results: (count) => `${String(count)} habits`,
          }}
          onValueChange={onValueChange}
          {...(props as object)}
        />
        <button type="submit">Next</button>
      </form>,
    );
    return { input: screen.getByRole('combobox', { name: 'Habits' }), onSubmit, onValueChange };
  }

  afterEach(() => vi.unstubAllGlobals());

  it('is an editable combobox over a multiselectable list (WCAG 1.3.1, 4.1.2)', async () => {
    const { input } = renderSearch();
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('placeholder', 'Search a habit');
    expect(input.closest('[role=presentation]')).not.toHaveAttribute('aria-expanded');
    await userEvent.click(input);
    const listbox = screen.getByRole('listbox', { name: 'Habits' });
    expect(listbox).toHaveAttribute('aria-multiselectable', 'true');
    expect(input).toHaveAttribute('aria-controls', listbox.id);
    // Every option and no all row.
    expect(within(listbox).getAllByRole('option')).toHaveLength(4);
    expect(input).toHaveFocus();
  });

  it('opens a list exactly as wide as the field', async () => {
    const { input } = renderSearch();
    await userEvent.click(input);
    const panel = screen.getByRole('dialog', { name: 'Habits' });
    expect(panel).toHaveClass('w-(--radix-popover-trigger-width)');
    expect(panel).not.toHaveClass('w-max');
    expect(panel).not.toHaveClass('min-w-0');
  });

  it('stays open on another press on the text', async () => {
    const { input } = renderSearch();
    await userEvent.click(input);
    await userEvent.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('filters without minding accents or case, and says how many match (WCAG 4.1.3)', async () => {
    const { input } = renderSearch();
    await userEvent.type(input, 'RAPI');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(activeOption(input)).toBe(option('Estiramiento rápido'));
    expect(screen.getByRole('status')).toHaveTextContent('1 habits');
    await userEvent.clear(input);
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('says that nothing matches, and Enter then does nothing', async () => {
    const { input, onSubmit, onValueChange } = renderSearch();
    await userEvent.type(input, 'zzz{Enter}');
    expect(screen.queryByRole('option')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('No habit matches');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('chooses several from the keyboard, still open, and never sends the form (WCAG 2.1.1)', async () => {
    const { input, onSubmit, onValueChange } = renderSearch();
    await userEvent.tab();
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowDown}{Enter}{ArrowDown}{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(['water', 'read']);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
    // A disabled option takes the keys, to say why, but not the choice.
    await userEvent.keyboard('{PageDown}{Enter}');
    expect(activeOption(input)).toBe(option(/Correr/));
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it('types a space instead of choosing', async () => {
    const { input, onValueChange } = renderSearch();
    await userEvent.type(input, 'tomar a');
    expect(input).toHaveValue('tomar a');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('shows the chosen ones in their order and removes each with its named button', async () => {
    const { input, onValueChange } = renderSearch({ defaultValue: ['read', 'water'] });
    const list = screen.getByRole('list', { name: 'Chosen habits' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Leer');
    await userEvent.click(screen.getByRole('button', { name: 'Remove Leer' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['water']);
    // The focus never falls to the page (WCAG 2.4.3).
    expect(screen.getByRole('button', { name: 'Remove Tomar agua' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole('list', { name: 'Chosen habits' })).toBeNull();
    expect(input).toHaveFocus();
  });

  it('keeps each remove button at 44 px (WCAG 2.5.8)', () => {
    renderSearch({ defaultValue: ['read'] });
    expect(screen.getByRole('button', { name: 'Remove Leer' })).toHaveClass('size-tap');
  });

  it('follows a controlled value and only reports the change', async () => {
    const { input, onValueChange } = renderSearch({ value: ['read'] });
    await userEvent.click(input);
    await userEvent.click(option('Tomar agua'));
    expect(onValueChange).toHaveBeenLastCalledWith(['read', 'water']);
    expect(option('Tomar agua')).toHaveAttribute('aria-selected', 'false');
  });

  it('closes with Escape or Tab and clears the text, not the choices', async () => {
    const { input } = renderSearch({ defaultValue: ['read'] });
    await userEvent.type(input, 'agua{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    await userEvent.type(input, 'agua');
    await userEvent.tab();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Remove Leer' })).toBeInTheDocument();
  });

  it('stays focusable but closed when disabled, and says why', async () => {
    const { input } = renderSearch({
      defaultValue: ['read'],
      disabled: true,
      disabledReason: 'Choose an area first',
    });
    await userEvent.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAccessibleDescription('Choose an area first');
    expect(screen.getByRole('button', { name: 'Remove Leer' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('moves the typing into the sheet on a phone and gives the focus back', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { input, onValueChange } = renderSearch();
    expect(input).toHaveAttribute('inputmode', 'none');
    await userEvent.click(input);
    const sheet = document.querySelector<HTMLElement>('[data-sheet]') as HTMLElement;
    const inside = within(sheet).getByRole('combobox', { name: 'Habits' });
    expect(inside).toHaveFocus();
    await userEvent.type(inside, 'leer{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(['read']);
    await userEvent.keyboard('{Escape}');
    expect(input).toHaveFocus();
  });
});
