import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  LogSheet,
  type LogSheetNumberField,
  type LogSheetProps,
} from '@/components/organisms/log-sheet';

const errorMessages: LogSheetNumberField['errorMessages'] = {
  valueMissing: 'Write an amount',
  badInput: 'Write a number',
  rangeUnderflow: 'Write 0 or more',
  rangeOverflow: 'Write a lower amount',
};

const base: LogSheetProps = {
  open: true,
  title: 'Log Drink water',
  closeLabel: 'Close',
  cancelLabel: 'Cancel',
  saveLabel: 'Save',
  locale: 'en-US',
  firstDay: '2026-11-02',
  lastDay: '2026-12-21',
  today: '2026-12-21',
  onClose: () => undefined,
  onSave: () => undefined,
  valueField: {
    label: 'Amount',
    helper: 'How much you drank',
    placeholder: '250',
    unit: 'ml',
    errorMessages,
  },
  dateField: {
    label: 'Day',
    helper: 'The day the log counts for',
    placeholder: 'mm/dd/yyyy',
    outOfRangeReason: 'Pick a day from Nov 2 to today',
    errorMessages: {
      valueMissing: 'Pick a day',
      rangeUnderflow: 'Pick a day from Nov 2 to today',
      rangeOverflow: 'Pick a day from Nov 2 to today',
    },
    calendar: {
      labels: {
        open: 'Choose a date',
        chooseMonth: 'Choose a month',
        chooseYear: 'Choose a year',
        previousMonth: 'Previous month',
        nextMonth: 'Next month',
        previousYear: 'Previous year',
        nextYear: 'Next year',
        previousYears: 'Previous years',
        nextYears: 'Next years',
      },
    },
  },
  noteField: {
    label: 'Note',
    helper: 'Optional, for your own record',
    placeholder: 'With lunch',
    counterLabel: (length, max) => `${length} of ${max} characters`,
  },
};

const moments: LogSheetProps['momentField'] = {
  label: 'Moment of the day',
  noneLabel: 'Any time',
  options: [
    { value: 'morning', label: 'Morning' },
    { value: 'afternoon', label: 'Afternoon' },
    { value: 'evening', label: 'Evening' },
  ],
};

const extra: LogSheetNumberField = {
  label: 'Time',
  helper: 'Optional',
  placeholder: '30',
  unit: 'min',
  errorMessages,
};

const valueInput = () => screen.getByRole('textbox', { name: /Amount/ });
const dateInput = () => screen.getByLabelText<HTMLInputElement>(/^Day/);
const noteInput = () => screen.getByRole('textbox', { name: /Note/ });

describe('LogSheet', () => {
  it('fills the value from a shortcut, which stays typed over, and saves it (WCAG 2.1.1)', async () => {
    const onSave = vi.fn();
    render(
      <LogSheet
        {...base}
        onSave={onSave}
        shortcutField={{
          label: 'Shortcuts',
          options: [
            { value: 1500, label: 'Minimum (1500 ml)' },
            { value: 0, label: 'I did not do it' },
          ],
        }}
      />,
    );
    const minimum = screen.getByRole('button', { name: 'Minimum (1500 ml)' });
    minimum.focus();
    await userEvent.keyboard('{Enter}');
    expect(minimum).toHaveAttribute('aria-pressed', 'true');
    await userEvent.clear(valueInput());
    await userEvent.type(valueInput(), '40');
    expect(minimum).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'I did not do it' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ value: 0 }));
  });

  it('hides the shortcuts while another day is chosen: they are of the first one', () => {
    render(
      <LogSheet
        {...base}
        shortcutField={{ label: 'Shortcuts', options: [{ value: 1500, label: 'Minimum' }] }}
      />,
    );
    expect(screen.getByRole('group', { name: 'Shortcuts' })).toBeInTheDocument();
    fireEvent.change(dateInput(), { target: { value: '2026-12-20' } });
    expect(screen.queryByRole('group', { name: 'Shortcuts' })).not.toBeInTheDocument();
  });

  it('is a modal dialog named by its title with the value, the day and the note (WCAG 1.3.1)', () => {
    render(<LogSheet {...base} />);
    expect(screen.getByRole('dialog', { name: 'Log Drink water' })).toHaveAttribute(
      'aria-modal',
      'true',
    );
    expect(valueInput()).toHaveAccessibleName('Amount ml');
    expect(valueInput()).toBeRequired();
    expect(noteInput()).toHaveAttribute('maxlength', '280');
    expect(screen.queryByRole('group', { name: 'Moment of the day' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Time/ })).not.toBeInTheDocument();
  });

  it('starts on today and limits the day from the habit start to today', () => {
    render(<LogSheet {...base} />);
    expect(dateInput()).toHaveValue('2026-12-21');
    expect(dateInput()).toHaveAttribute('min', '2026-11-02');
    expect(dateInput()).toHaveAttribute('max', '2026-12-21');
  });

  it('saves the value, the day and the trimmed note, with no moment and no extra value', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<LogSheet {...base} onSave={onSave} />);
    await user.type(valueInput(), '500');
    fireEvent.change(dateInput(), { target: { value: '2026-12-20' } });
    await user.type(noteInput(), '  With lunch ');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      extraValue: null,
      localDate: '2026-12-20',
      moment: null,
      note: 'With lunch',
      value: 500,
    });
  });

  it('shows the logs of the day and how it ends with the value typed', async () => {
    const user = userEvent.setup();
    render(
      <LogSheet
        {...base}
        logged={<p>10 min at 7:40</p>}
        resultText={(value) => `Then ${10 + value}`}
      />,
    );
    expect(screen.getByText('10 min at 7:40')).toBeInTheDocument();
    expect(screen.queryByText(/^Then/)).toBeNull();
    await user.type(valueInput(), '10');
    expect(screen.getByRole('status')).toHaveTextContent('Then 20');
  });

  it('starts again from the log it is given to edit', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LogSheet {...base} />);
    await user.type(valueInput(), '500');
    rerender(<LogSheet {...base} logId="log" defaultValue={250} defaultNote="At lunch" />);
    expect(valueInput()).toHaveValue('250');
    expect(screen.getByDisplayValue('At lunch')).toBeInTheDocument();
  });

  it('asks for no day without its field and logs the one it starts on', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<LogSheet {...base} dateField={undefined} defaultDate="2026-12-20" onSave={onSave} />);
    expect(screen.queryByLabelText(/^Day/)).toBeNull();
    await user.type(valueInput(), '500');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ localDate: '2026-12-20' }));
  });

  it('saves the moment and the extra value when the habit has them (WCAG 1.3.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <LogSheet
        {...base}
        onSave={onSave}
        momentField={moments}
        extraField={extra}
        defaultValue={5}
      />,
    );
    const group = screen.getByRole('group', { name: 'Moment of the day' });
    expect(screen.getByRole('button', { name: 'Any time' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Evening' }));
    expect(group).toContainElement(screen.getByRole('button', { name: 'Evening' }));
    await user.type(screen.getByRole('textbox', { name: /Time/ }), '31');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      extraValue: 31,
      localDate: '2026-12-21',
      moment: 'evening',
      note: '',
      value: 5,
    });
  });

  it('clears the moment with its first chip', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <LogSheet
        {...base}
        onSave={onSave}
        momentField={moments}
        defaultMoment="morning"
        defaultValue={250}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Any time' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ moment: null }));
  });

  it('saves with Enter in the value field (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<LogSheet {...base} onSave={onSave} defaultValue={250} />);
    await user.click(valueInput());
    await user.keyboard('{Enter}');
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ value: 250 }));
  });

  it('does not save an empty value or a day out of range, and says why on the field (WCAG 3.3.1)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<LogSheet {...base} onSave={onSave} />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(valueInput()).toHaveAccessibleDescription('Write an amount');
    expect(valueInput()).toHaveFocus();
    await user.type(valueInput(), '250');
    fireEvent.change(dateInput(), { target: { value: '2026-12-23' } });
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(dateInput()).toHaveAccessibleDescription('Pick a day from Nov 2 to today');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows the errors the server returned under their fields', () => {
    render(
      <LogSheet
        {...base}
        extraField={extra}
        errors={{ value: 'Too high', extraValue: 'Too long', date: 'Before the habit started' }}
      />,
    );
    expect(valueInput()).toHaveAccessibleDescription('Too high');
    expect(screen.getByRole('textbox', { name: /Time/ })).toHaveAccessibleDescription('Too long');
    expect(dateInput()).toHaveAccessibleDescription('Before the habit started');
  });

  it('starts again from its defaults each time it opens', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LogSheet {...base} defaultValue={250} />);
    await user.clear(valueInput());
    await user.type(valueInput(), '600');
    rerender(<LogSheet {...base} defaultValue={250} open={false} />);
    rerender(<LogSheet {...base} defaultValue={250} open />);
    expect(valueInput()).toHaveValue('250');
  });

  it('keeps a blocked Save focusable, says why and does not save (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <LogSheet
        {...base}
        defaultValue={10}
        onSave={onSave}
        banner={<p>This day is already logged</p>}
        saveDisabled
        saveDisabledReason="This day is already logged."
      />,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveAccessibleDescription('This day is already logged.');
    await user.click(save);
    fireEvent.submit(dateInput().form!);
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText('This day is already logged').compareDocumentPosition(valueInput()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('marks Save busy while the log is written and closes with Cancel (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(
      <LogSheet
        {...base}
        defaultValue={250}
        onSave={onSave}
        onClose={onClose}
        saving
        savingReason="Saving the log"
      />,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    await user.click(save);
    expect(onSave).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('gives each field a visible label and a helper that says what it expects (WCAG 3.3.2)', () => {
    render(<LogSheet {...base} />);
    for (const label of ['Amount', 'Day', 'Note'])
      expect(screen.getAllByText(label)[0]).toBeVisible();
    for (const helper of [
      'How much you drank',
      'The day the log counts for',
      'Optional, for your own record',
    ])
      expect(screen.getByText(helper)).toBeVisible();
  });

  it('says in a tooltip why a day out of range cannot be chosen (WCAG 4.1.2)', async () => {
    render(<LogSheet {...base} />);
    await userEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
    expect(
      screen.getByRole('button', { name: 'Wednesday, December 23, 2026' }),
    ).toHaveAccessibleDescription('Pick a day from Nov 2 to today');
  });
});
