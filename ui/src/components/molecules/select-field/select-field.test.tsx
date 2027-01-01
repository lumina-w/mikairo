import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SelectField, type SelectFieldOption } from '@/components/molecules/select-field';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const days: SelectFieldOption[] = [
  { value: '0', label: 'Monday' },
  { value: '1', label: 'Tuesday' },
  { value: '5', label: 'Saturday', disabled: true, disabledReason: 'Not available yet' },
  { value: '6', label: 'Sunday' },
];

const timezones: SelectFieldOption[] = [
  { value: 'America/Bogota', label: 'Bogotá', description: 'UTC-5', group: 'America' },
  { value: 'Europe/Madrid', label: 'Madrid', description: 'UTC+1', group: 'Europe' },
  { value: 'America/New_York', label: 'New York', description: 'UTC-5', group: 'America' },
];

const timezoneLabels = {
  empty: 'No timezone matches',
  filter: 'Search timezone',
  results: (count: number) => `${count} timezones`,
};

function renderDays(props: Partial<Parameters<typeof SelectField>[0]> = {}) {
  const onValueChange = vi.fn();
  render(
    <SelectField
      label="Week starts on"
      labels={{ empty: 'No day matches' }}
      options={days}
      placeholder="Choose a day"
      onValueChange={onValueChange}
      {...(props as object)}
    />,
  );
  return { combobox: screen.getByRole('combobox', { name: 'Week starts on' }), onValueChange };
}

describe('SelectField', () => {
  it('names the combobox with its label and shows the placeholder until a choice (WCAG 3.3.2, 4.1.2)', () => {
    const { combobox } = renderDays();
    expect(combobox).toHaveAttribute('aria-haspopup', 'listbox');
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    expect(combobox).toHaveTextContent('Choose a day');
    expect(combobox).toHaveAttribute('tabindex', '0');
  });

  it('opens with the arrow keys on the chosen option and keeps the focus on the combobox (WCAG 2.1.1, 4.1.2)', async () => {
    const { combobox } = renderDays({ defaultValue: '1' });
    combobox.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    const listbox = screen.getByRole('listbox', { name: 'Week starts on' });
    expect(combobox).toHaveAttribute('aria-controls', listbox.id);
    expect(combobox).toHaveFocus();
    const active = screen.getByRole('option', { name: 'Tuesday' });
    expect(combobox).toHaveAttribute('aria-activedescendant', active.id);
    expect(active).toHaveAttribute('aria-selected', 'true');
  });

  it.each(['{Enter}', ' ', '{ArrowUp}'])('opens from the keyboard with %s', async (key) => {
    const { combobox } = renderDays();
    combobox.focus();
    await userEvent.keyboard(key);
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    expect(combobox).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Monday' }).id,
    );
  });

  it('stops on a disabled option without choosing it, jumps with Home and End, and chooses with Enter (WCAG 2.1.1)', async () => {
    const { combobox, onValueChange } = renderDays();
    combobox.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    const saturday = screen.getByRole('option', { name: /Saturday/ });
    expect(combobox).toHaveAttribute('aria-activedescendant', saturday.id);
    expect(document.querySelector('[data-side]')).toHaveTextContent('Not available yet');
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowDown}');
    expect(combobox).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Sunday' }).id,
    );
    await userEvent.keyboard('{Home}');
    expect(combobox).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Monday' }).id,
    );
    await userEvent.keyboard('{End}{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('6');
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    expect(combobox).toHaveTextContent('Sunday');
    expect(combobox).toHaveFocus();
  });

  it('types ahead to the option that starts with the typed letters', async () => {
    const { combobox } = renderDays();
    combobox.focus();
    await userEvent.keyboard('s');
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    expect(combobox).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Sunday' }).id,
    );
    await userEvent.keyboard('t');
    expect(combobox).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Sunday' }).id,
    );
  });

  it('closes with Escape and returns the focus to the combobox (WCAG 2.4.3)', async () => {
    const { combobox, onValueChange } = renderDays();
    await userEvent.click(combobox);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(combobox).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('closes with Tab without choosing', async () => {
    const { combobox, onValueChange } = renderDays();
    combobox.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.tab();
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('chooses an option with a click and ignores a disabled one', async () => {
    const { combobox, onValueChange } = renderDays();
    await userEvent.click(combobox);
    await userEvent.click(screen.getByRole('option', { name: /Saturday/ }));
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('option', { name: 'Tuesday' }));
    expect(onValueChange).toHaveBeenCalledWith('1');
    expect(combobox).toHaveTextContent('Tuesday');
    await waitFor(() => expect(combobox).toHaveFocus());
  });

  it('describes the combobox with the hint, then the error, and marks it invalid and required (WCAG 1.3.1, 3.3.1, 3.3.2)', () => {
    const { combobox } = renderDays({
      hint: 'Your weeks start on this day',
      error: 'Choose a day to continue',
      required: true,
    });
    const hint = screen.getByText('Your weeks start on this day');
    const error = screen.getByRole('alert');
    expect(combobox.getAttribute('aria-describedby')?.split(' ')).toEqual([
      hint.closest('p')?.id,
      error.id,
    ]);
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(combobox).toHaveAttribute('aria-required', 'true');
  });

  it('says in the name that a field is optional (WCAG 3.3.2)', () => {
    render(
      <SelectField
        label="Week starts on"
        labels={{ empty: 'No day matches' }}
        optionalLabel="(optional)"
        options={days}
        placeholder="Choose a day"
      />,
    );
    const combobox = screen.getByRole('combobox', { name: 'Week starts on (optional)' });
    expect(combobox).not.toHaveAttribute('aria-required');
  });

  it('stays focusable but closed when disabled, and says why', async () => {
    const { combobox } = renderDays({ disabled: true, disabledReason: 'Set by your organization' });
    expect(combobox).toHaveAttribute('aria-disabled', 'true');
    await userEvent.tab();
    expect(combobox).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.click(combobox);
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    expect(combobox).toHaveAccessibleDescription('Set by your organization');
  });

  it('keeps the control and every option at least 44 px high (WCAG 2.5.8)', async () => {
    const { combobox } = renderDays();
    expect(combobox).toHaveClass('h-control-md');
    await userEvent.click(combobox);
    for (const option of screen.getAllByRole('option'))
      expect(option).toHaveClass('min-h-(--mk-size-control-md)');
  });

  it('sends the chosen value with the form through a hidden input', () => {
    const { container } = render(
      <SelectField
        label="Week starts on"
        labels={{ empty: 'No day matches' }}
        name="week_start_day"
        options={days}
        placeholder="Choose a day"
        defaultValue="6"
      />,
    );
    expect(container.querySelector('input[type="hidden"]')).toHaveAttribute(
      'name',
      'week_start_day',
    );
    expect(container.querySelector('input[type="hidden"]')).toHaveValue('6');
  });

  it('lists groups with their names and keeps their options together (WCAG 1.3.1)', async () => {
    render(
      <SelectField
        label="Timezone"
        labels={timezoneLabels}
        options={timezones}
        placeholder="Choose a timezone"
      />,
    );
    const combobox = screen.getByRole('combobox', { name: 'Timezone' });
    combobox.focus();
    await userEvent.keyboard('{ArrowDown}');
    const america = screen.getByRole('group', { name: 'America' });
    expect(america).toContainElement(screen.getByRole('option', { name: /New York/ }));
    expect(screen.getByRole('group', { name: 'Europe' })).toContainElement(
      screen.getByRole('option', { name: /Madrid/ }),
    );
    // The keys follow the listed order: Bogotá, New York, then Madrid.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(combobox).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: /Madrid/ }).id,
    );
  });

  it('filters without case or accents, moves the focus to the filter and announces the count (WCAG 4.1.3)', async () => {
    const onValueChange = vi.fn();
    render(
      <SelectField
        filterable
        label="Timezone"
        labels={timezoneLabels}
        options={timezones}
        placeholder="Choose a timezone"
        onValueChange={onValueChange}
      />,
    );
    const combobox = screen.getByRole('combobox', { name: 'Timezone' });
    await userEvent.click(combobox);
    const filter = screen.getByRole('combobox', { name: 'Search timezone' });
    await waitFor(() => expect(filter).toHaveFocus());
    expect(filter).toHaveAttribute('aria-autocomplete', 'list');
    await userEvent.type(filter, 'BOGOTA');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('1 timezones');
    expect(filter).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: /Bogotá/ }).id,
    );
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('America/Bogota');
    await waitFor(() => expect(combobox).toHaveFocus());
  });

  it('matches the description too and shows the empty text when nothing matches', async () => {
    render(
      <SelectField
        filterable
        label="Timezone"
        labels={timezoneLabels}
        options={timezones}
        placeholder="Choose a timezone"
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Timezone' }));
    const filter = screen.getByRole('combobox', { name: 'Search timezone' });
    await userEvent.type(filter, 'utc-5');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    await userEvent.clear(filter);
    await userEvent.type(filter, 'Tokyo');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('No timezone matches')).toBeInTheDocument();
  });

  it('marks the list busy and names the spinner while loading', () => {
    render(
      <SelectField
        defaultOpen
        label="Timezone"
        labels={{ ...timezoneLabels, loading: 'Loading…' }}
        loading
        options={[]}
        placeholder="Choose a timezone"
      />,
    );
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  });

  it('opens on mount without taking the focus', () => {
    renderDays({ defaultOpen: true });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it('marks the chosen option with a check and a semibold label, not by colour alone (WCAG 1.4.1)', async () => {
    const { combobox } = renderDays({ defaultValue: '1' });
    await userEvent.click(combobox);
    const chosen = screen.getByRole('option', { name: 'Tuesday' });
    expect(chosen).toHaveAttribute('aria-selected', 'true');
    expect(chosen.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('Tuesday', { selector: '[role=option] span' })).toHaveClass(
      'font-(weight:--mk-font-weight-semibold)',
    );
    expect(screen.getByRole('option', { name: 'Monday' }).querySelector('svg')).toBeNull();
  });

  it('keeps the value, the placeholder and the messages at 4.5:1 in light and dark (WCAG 1.4.3)', () => {
    renderDays({ hint: 'Your weeks start on this day' });
    expect(screen.getByText('Choose a day')).toHaveClass('text-fg-subtle');
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted', 'fg-subtle', 'danger-text'] as const)
        for (const background of ['surface', 'surface-elevated'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('opens a list exactly as wide as the control', async () => {
    const { combobox } = renderDays();
    await userEvent.click(combobox);
    const panel = screen.getByRole('dialog', { name: 'Week starts on' });
    expect(panel).toHaveClass('w-(--radix-popover-trigger-width)');
    expect(panel).not.toHaveClass('w-max');
    expect(panel).not.toHaveClass('min-w-0');
  });

  it('takes the focus with Tab and keeps the shared 2 px action outline (WCAG 2.4.7)', async () => {
    const { combobox } = renderDays();
    await userEvent.tab();
    expect(combobox).toHaveFocus();
    expect(combobox).toHaveClass(
      'focus-visible:outline-(length:--mk-border-width-focus)',
      'focus-visible:outline-offset-(--mk-offset-focus)',
      'focus-visible:outline-action',
    );
  });
});
