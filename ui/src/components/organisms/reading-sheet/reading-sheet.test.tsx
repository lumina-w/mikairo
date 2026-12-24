import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ReadingSheet, type ReadingSheetProps } from '@/components/organisms/reading-sheet';

const base: ReadingSheetProps = {
  open: true,
  title: 'Add a value to Weight',
  closeLabel: 'Close',
  cancelLabel: 'Cancel',
  saveLabel: 'Save',
  locale: 'en-US',
  firstDay: '2026-12-01',
  deadline: '2026-12-31',
  today: '2026-12-21',
  onClose: () => undefined,
  onSave: () => undefined,
  valueField: {
    label: 'Value',
    helper: 'Your weight that morning',
    placeholder: '72',
    unit: 'kg',
    errorMessages: {
      valueMissing: 'Write a value',
      badInput: 'Write a whole number',
      rangeUnderflow: 'Write 0 or more',
      rangeOverflow: 'Write a lower value',
    },
  },
  dateField: {
    label: 'Day',
    helper: 'One value per day',
    placeholder: 'mm/dd/yyyy',
    outOfRangeReason: 'Pick a day from Dec 1 to today',
    errorMessages: {
      valueMissing: 'Pick a day',
      rangeUnderflow: 'Pick a day from Dec 1 to today',
      rangeOverflow: 'Pick a day from Dec 1 to today',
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
    placeholder: 'After the holidays',
    counterLabel: (length, max) => `${length} of ${max} characters`,
  },
};

const valueInput = () => screen.getByRole('textbox', { name: /Value/ });
const dateInput = () => screen.getByLabelText<HTMLInputElement>(/^Day/);
const noteInput = () => screen.getByRole('textbox', { name: /Note/ });

describe('ReadingSheet', () => {
  it('is a modal dialog named by its title and described by its sentence (WCAG 1.3.1)', () => {
    render(<ReadingSheet {...base} description="Minimum 75 kg, target 70 kg" />);
    const dialog = screen.getByRole('dialog', { name: 'Add a value to Weight' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('Minimum 75 kg, target 70 kg');
  });

  it('holds the value with its unit, the day and the note, in that order (WCAG 1.3.1, 1.3.2)', () => {
    render(<ReadingSheet {...base} />);
    expect(valueInput()).toHaveAccessibleName('Value kg');
    const fields = [valueInput(), dateInput(), noteInput()];
    for (let index = 1; index < fields.length; index += 1)
      expect(
        fields[index - 1]!.compareDocumentPosition(fields[index]!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    expect(noteInput()).toHaveAttribute('maxlength', '280');
  });

  it('limits the day from the first counted day to today when today comes before the deadline', () => {
    render(<ReadingSheet {...base} />);
    expect(dateInput()).toHaveAttribute('min', '2026-12-01');
    expect(dateInput()).toHaveAttribute('max', '2026-12-21');
    expect(dateInput()).toHaveValue('2026-12-21');
  });

  it('limits the day to the deadline once it has passed', () => {
    render(<ReadingSheet {...base} today="2027-01-02" />);
    expect(dateInput()).toHaveAttribute('max', '2026-12-31');
    expect(dateInput()).toHaveValue('2026-12-31');
  });

  it('saves the reading it owns with Save', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ReadingSheet {...base} onSave={onSave} />);
    await user.type(valueInput(), '74');
    fireEvent.change(dateInput(), { target: { value: '2026-12-20' } });
    await user.type(noteInput(), '  After the trip ');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      localDate: '2026-12-20',
      note: 'After the trip',
      value: 74,
    });
  });

  it('saves with Enter in the value field (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ReadingSheet {...base} onSave={onSave} defaultValue={75} />);
    await user.click(valueInput());
    await user.keyboard('{Enter}');
    expect(onSave).toHaveBeenCalledWith({ localDate: '2026-12-21', note: '', value: 75 });
  });

  it('keeps Enter in the note as a new line (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ReadingSheet {...base} onSave={onSave} defaultValue={75} />);
    await user.type(noteInput(), 'Morning{Enter}run');
    expect(onSave).not.toHaveBeenCalled();
    expect(noteInput()).toHaveValue('Morning\nrun');
  });

  it('does not save an empty value and shows its message on the field (WCAG 3.3.1)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ReadingSheet {...base} onSave={onSave} />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(valueInput()).toHaveAccessibleDescription('Write a value');
    expect(valueInput()).toHaveFocus();
  });

  it('does not save a day before the first counted day', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ReadingSheet {...base} onSave={onSave} defaultValue={75} />);
    fireEvent.change(dateInput(), { target: { value: '2026-11-30' } });
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(dateInput()).toHaveAccessibleDescription('Pick a day from Dec 1 to today');
  });

  it('shows the errors the server returned under their fields', () => {
    render(
      <ReadingSheet
        {...base}
        errors={{ value: 'The value is too high', date: 'The goal ended on Dec 31' }}
      />,
    );
    expect(valueInput()).toHaveAccessibleDescription('The value is too high');
    expect(dateInput()).toHaveAccessibleDescription('The goal ended on Dec 31');
  });

  it('works with fields the product owns', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    function Owned() {
      const [value, setValue] = useState<number | null>(73);
      const [date, setDate] = useState('2026-12-19');
      const [note, setNote] = useState('Morning');
      return (
        <>
          <output data-testid="state">{`${value}|${date}|${note}`}</output>
          <ReadingSheet
            {...base}
            onSave={onSave}
            value={value}
            onValueChange={setValue}
            date={date}
            onDateChange={setDate}
            note={note}
            onNoteChange={setNote}
          />
        </>
      );
    }
    render(<Owned />);
    expect(valueInput()).toHaveValue('73');
    expect(dateInput()).toHaveValue('2026-12-19');
    await user.clear(valueInput());
    await user.type(valueInput(), '72');
    await user.type(noteInput(), ' run');
    expect(screen.getByTestId('state')).toHaveTextContent('72|2026-12-19|Morning run');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      localDate: '2026-12-19',
      note: 'Morning run',
      value: 72,
    });
  });

  it('starts again from its defaults each time it opens', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ReadingSheet {...base} defaultValue={75} />);
    await user.clear(valueInput());
    await user.type(valueInput(), '60');
    rerender(<ReadingSheet {...base} defaultValue={75} open={false} />);
    rerender(<ReadingSheet {...base} defaultValue={75} open />);
    expect(valueInput()).toHaveValue('75');
  });

  it('keeps a blocked Save focusable, says why and does not save (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <ReadingSheet
        {...base}
        defaultValue={75}
        onSave={onSave}
        saveDisabled
        saveDisabledReason="You are offline. Connect to save it."
      />,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveAccessibleDescription('You are offline. Connect to save it.');
    await user.click(save);
    fireEvent.submit(dateInput().form!);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('marks Save busy while the reading is written (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <ReadingSheet
        {...base}
        defaultValue={75}
        onSave={onSave}
        saving
        savingReason="Saving the value"
      />,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    await user.click(save);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('closes without saving with Cancel and with Escape (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(<ReadingSheet {...base} onClose={onClose} onSave={onSave} />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows the banner before the fields (WCAG 1.3.2)', () => {
    render(<ReadingSheet {...base} banner={<p>This goal is closed</p>} />);
    const banner = screen.getByText('This goal is closed');
    expect(
      banner.compareDocumentPosition(valueInput()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('gives each field a visible label and a helper that says what it expects (WCAG 3.3.2)', () => {
    render(<ReadingSheet {...base} />);
    for (const label of ['Value', 'Day', 'Note'])
      expect(screen.getAllByText(label)[0]).toBeVisible();
    for (const helper of [
      'Your weight that morning',
      'One value per day',
      'Optional, for your own record',
    ])
      expect(screen.getByText(helper)).toBeVisible();
  });

  it('says in a tooltip why a day out of range cannot be chosen (WCAG 4.1.2)', async () => {
    render(<ReadingSheet {...base} />);
    await userEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
    expect(
      screen.getByRole('button', { name: 'Tuesday, December 22, 2026' }),
    ).toHaveAccessibleDescription('Pick a day from Dec 1 to today');
  });
});
