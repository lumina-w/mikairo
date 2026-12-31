import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FormField, type FormFieldProps } from '@/components/molecules/form-field';

const errorMessages = {
  valueMissing: 'Fill in this field',
  typeMismatch: 'Enter an email like name@example.com',
  patternMismatch: 'Enter an email like name@example.com',
  rangeUnderflow: 'Enter a higher value',
  rangeOverflow: 'Enter a lower value',
};
const text = {
  label: 'Habit name',
  helper: 'A short name',
  placeholder: 'Morning reading',
  maxLength: 40,
  counterLabel: (length: number, maxLength: number) => `${length} of ${maxLength} characters`,
  errorMessages,
} satisfies FormFieldProps;

const calendar = {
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
    today: 'Today',
    clear: 'Clear',
  },
  locale: 'en',
  today: '2026-12-19',
};

const clock = {
  labels: {
    open: 'Choose a time',
    hours: 'Hours',
    minutes: 'Minutes',
    period: 'AM or PM',
  },
  locale: 'en',
};

describe('FormField', () => {
  it('renders on the server with its label, placeholder and helper', () => {
    const html = renderToStaticMarkup(<FormField {...text} />);
    expect(html).toContain('Habit name');
    expect(html).toContain('placeholder="Morning reading"');
    expect(html).toContain('A short name');
  });

  it('ties the label, the helper and the counter to the input (WCAG 1.3.1)', () => {
    render(<FormField {...text} defaultValue="Read" />);
    const input = screen.getByRole('textbox', { name: 'Habit name' });
    expect(input).toHaveAccessibleDescription('A short name 4 of 40 characters');
    expect(input).toHaveAttribute('maxlength', '40');
  });

  it('passes the autofill hint to the control (WCAG 1.3.5)', () => {
    render(<FormField {...text} type="email" label="Email" autoComplete="email" />);
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('autocomplete', 'email');
  });

  it('names the control by its label and exposes required and invalid (WCAG 4.1.2)', () => {
    render(<FormField {...text} required error="This name is taken" />);
    const input = screen.getByRole('textbox', { name: 'Habit name' });
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('counts as the person types', async () => {
    render(<FormField {...text} />);
    await userEvent.type(screen.getByRole('textbox'), 'Run');
    expect(screen.getByText('3/40')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('3 of 40 characters')).toBeInTheDocument();
  });

  it('marks a required field with an asterisk and the required attribute (WCAG 3.3.2)', () => {
    const { container } = render(<FormField {...text} required />);
    expect(screen.getByRole('textbox', { name: 'Habit name' })).toBeRequired();
    expect(container.querySelector('label [data-required]')).not.toBeNull();
  });

  it('says in the name that a field is optional (WCAG 3.3.2)', () => {
    render(<FormField {...text} optionalLabel="(optional)" />);
    expect(screen.getByRole('textbox', { name: 'Habit name (optional)' })).not.toBeRequired();
  });

  it('waits for the person to leave before it shows an error, then checks every change (WCAG 3.3.1)', async () => {
    render(<FormField {...text} required />);
    const input = screen.getByRole('textbox');
    await userEvent.click(input);
    expect(screen.queryByText('Fill in this field')).toBeNull();
    await userEvent.tab();
    expect(screen.getByText('Fill in this field')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await userEvent.type(input, 'Read');
    expect(screen.queryByText('Fill in this field')).toBeNull();
    expect(screen.getByText('A short name')).toBeInTheDocument();
  });

  it('checks an email for its shape and a dot in the domain, suggesting the fix (WCAG 3.3.3)', async () => {
    render(
      <FormField
        {...text}
        type="email"
        label="Email"
        placeholder="name@example.com"
        maxLength={254}
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    await userEvent.type(input, 'ana@host');
    await userEvent.tab();
    expect(screen.getByText('Enter an email like name@example.com')).toBeInTheDocument();
    await userEvent.type(input, '.com');
    expect(screen.queryByText('Enter an email like name@example.com')).toBeNull();
  });

  it('keeps a number within its range and shows no counter', async () => {
    render(
      <FormField
        type="number"
        label="Minimum"
        helper="In pages"
        placeholder="10"
        min={1}
        max={999}
        errorMessages={errorMessages}
      />,
    );
    const input = screen.getByRole('spinbutton', { name: 'Minimum' });
    expect(input).toHaveAttribute('inputmode', 'numeric');
    await userEvent.type(input, '1000');
    await userEvent.tab();
    expect(screen.getByText('Enter a lower value')).toBeInTheDocument();
    expect(screen.queryByText(/\/\d+$/)).toBeNull();
  });

  it('keeps a date after its minimum', async () => {
    const { container } = render(
      <FormField
        type="date"
        calendar={calendar}
        label="Start date"
        helper="The first day"
        placeholder="dd/mm/yyyy"
        min="2026-12-01"
        outOfRangeReason="Pick a date from December 1 on"
        errorMessages={errorMessages}
      />,
    );
    const input = container.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '2026-11-30' } });
    fireEvent.blur(input);
    expect(screen.getByText('Enter a higher value')).toBeInTheDocument();
  });

  it('opens the product calendar and writes the picked day like typing', async () => {
    const onChange = vi.fn();
    const { container } = render(
      <FormField
        type="date"
        calendar={calendar}
        label="Start date"
        helper="The first day"
        placeholder="dd/mm/yyyy"
        errorMessages={errorMessages}
        onChange={onChange}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
    const dialog = screen.getByRole('dialog', { name: 'Choose a date' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saturday, December 19, 2026' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Tuesday, December 22, 2026' }));
    const input = container.querySelector('input[type="date"]') as HTMLInputElement;
    expect(input).toHaveValue('2026-12-22');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the panel on mount with defaultOpen, without moving the focus', async () => {
    render(
      <FormField
        type="date"
        calendar={{ ...calendar, defaultOpen: true }}
        label="Start date"
        helper="The first day"
        placeholder="dd/mm/yyyy"
        defaultValue="2026-12-09"
        errorMessages={errorMessages}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Choose a date' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Wednesday, December 9, 2026' })).toHaveAttribute(
      'data-selected',
    );
    expect(document.body).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
    await userEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
    expect(screen.getByRole('button', { name: 'Wednesday, December 9, 2026' })).toHaveFocus();
  });

  it('opens the calendar with Alt and Down from the field (WCAG 2.1.1)', async () => {
    const { container } = render(
      <FormField
        type="date"
        calendar={calendar}
        label="Start date"
        helper="The first day"
        placeholder="dd/mm/yyyy"
        errorMessages={errorMessages}
      />,
    );
    const input = container.querySelector('input[type="date"]') as HTMLInputElement;
    expect(input).toHaveAttribute('data-own-picker');
    input.focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(screen.getByRole('dialog', { name: 'Choose a date' })).toBeInTheDocument();
  });

  it('hides the picker of the browser from a date that cannot be edited', () => {
    const { container } = render(
      <FormField
        type="date"
        calendar={calendar}
        label="Birth date"
        placeholder="dd/mm/yyyy"
        errorMessages={errorMessages}
        readOnly
        readOnlyReason="It comes from your account."
        defaultValue="1996-04-12"
      />,
    );
    expect(container.querySelector('input[type="date"]')).toHaveAttribute('data-own-picker');
    expect(screen.queryByRole('button', { name: 'Choose a date' })).toBeNull();
  });

  it('opens the time columns and closes once the minute is picked', async () => {
    const onChange = vi.fn();
    const { container } = render(
      <FormField
        type="time"
        clock={clock}
        label="Reminder"
        helper="When to remind you"
        placeholder="08:00"
        errorMessages={errorMessages}
        onChange={onChange}
      />,
    );
    const input = container.querySelector('input[type="time"]') as HTMLInputElement;
    expect(input).toHaveAttribute('data-own-picker');
    await userEvent.click(screen.getByRole('button', { name: 'Choose a time' }));
    const hours = screen.getByRole('group', { name: 'Hours' });
    await userEvent.click(within(hours).getByRole('button', { name: '8' }));
    expect(input).toHaveValue('08:00');
    expect(screen.getByRole('dialog', { name: 'Choose a time' })).toBeInTheDocument();
    const period = screen.getByRole('group', { name: 'AM or PM' });
    await userEvent.click(within(period).getByRole('button', { name: 'PM' }));
    expect(input).toHaveValue('20:00');
    const minutes = screen.getByRole('group', { name: 'Minutes' });
    await userEvent.click(within(minutes).getByRole('button', { name: '30' }));
    expect(input).toHaveValue('20:30');
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives every time out of min and max the reason why, in a tooltip (WCAG 4.1.2)', async () => {
    render(
      <FormField
        type="time"
        clock={clock}
        min="08:00"
        max="21:00"
        outOfRangeReason="Pick a time between 08:00 and 21:00"
        label="Reminder"
        helper="When to remind you"
        placeholder="08:00"
        errorMessages={errorMessages}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Choose a time' }));
    const hours = screen.getByRole('group', { name: 'Hours' });
    expect(within(hours).getByRole('button', { name: '6' })).toHaveAccessibleDescription(
      'Pick a time between 08:00 and 21:00',
    );
  });

  it('requires the out-of-range reason exactly when a time range is set', () => {
    const time = {
      type: 'time',
      clock,
      label: 'Reminder',
      placeholder: '08:00',
      errorMessages,
    } as const;
    render(<FormField {...time} />);
    render(<FormField {...time} min="08:00" outOfRangeReason="Pick a later time" />);
    // @ts-expect-error A min without its reason would fade times with no reason.
    render(<FormField {...time} min="08:00" />);
    // @ts-expect-error The reason belongs to a time field.
    render(<FormField {...text} outOfRangeReason="Why" />);
  });

  it('gives every day out of min and max the reason why, in a tooltip (WCAG 4.1.2)', async () => {
    render(
      <FormField
        type="date"
        calendar={{ ...calendar, today: '2026-12-19' }}
        min="2026-12-14"
        outOfRangeReason="Pick a date from December 14 on"
        label="Start date"
        helper="The first day"
        placeholder="dd/mm/yyyy"
        errorMessages={errorMessages}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: calendar.labels.open }));
    expect(
      screen.getByRole('button', { name: 'Thursday, December 10, 2026' }),
    ).toHaveAccessibleDescription('Pick a date from December 14 on');
  });

  it('requires the out-of-range reason exactly when a date range is set', () => {
    const date = {
      type: 'date',
      calendar,
      label: 'Start date',
      placeholder: 'dd/mm/yyyy',
      errorMessages,
    } as const;
    render(<FormField {...date} />);
    render(<FormField {...date} max="2026-12-31" outOfRangeReason="Pick a date this year" />);
    // @ts-expect-error A max without its reason would fade days with no reason.
    render(<FormField {...date} max="2026-12-31" />);
  });

  it('gives the caller its ref on a date field that opens the calendar', () => {
    const ref = { current: null as HTMLInputElement | HTMLTextAreaElement | null };
    render(
      <FormField
        ref={ref}
        type="date"
        calendar={calendar}
        name="start"
        label="Start date"
        helper="The first day"
        placeholder="dd/mm/yyyy"
        errorMessages={errorMessages}
      />,
    );
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toHaveAttribute('name', 'start');
  });

  it('gives the caller its ref on a text field', () => {
    const ref = vi.fn();
    render(<FormField {...text} ref={ref} />);
    expect(ref).toHaveBeenCalledWith(screen.getByRole('textbox'));
  });

  it('shows its messages when the form is submitted, not the browser bubble', () => {
    const { container } = render(
      <form>
        <FormField {...text} required />
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    let valid = true;
    act(() => {
      valid = form.checkValidity();
    });
    expect(valid).toBe(false);
    expect(screen.getByText('Fill in this field')).toBeInTheDocument();
  });

  it('falls back to the browser message for a reason the product left out', async () => {
    render(<FormField {...text} required errorMessages={{}} />);
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.tab();
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('lets an outside error win over the helper', () => {
    render(<FormField {...text} error="That name is taken" />);
    expect(screen.getByText('That name is taken')).toBeInTheDocument();
    expect(screen.queryByText('A short name')).toBeNull();
  });

  it('collapses the message line without a helper and still shows an error there', async () => {
    const { container } = render(
      <FormField
        type="email"
        label="Email"
        placeholder="name@example.com"
        errorMessages={errorMessages}
        required
      />,
    );
    const control = screen.getByRole('textbox', { name: 'Email' });
    expect(control).not.toHaveAttribute('aria-describedby');
    expect(container.firstElementChild?.children).toHaveLength(2);
    fireEvent.blur(control);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(errorMessages.valueMissing);
    expect(control).toHaveAccessibleDescription(errorMessages.valueMissing);
  });

  it('keeps the counter on its own line when a counted field has no helper', () => {
    render(<FormField {...text} helper={undefined} defaultValue="abc" />);
    const control = screen.getByRole('textbox');
    expect(screen.getByText('3/40')).toBeInTheDocument();
    expect(control.getAttribute('aria-describedby')).toBe(`${control.id}-counter`);
  });

  it('holds a password with its toggle and a note in a textarea', async () => {
    const { rerender } = render(
      <FormField
        {...text}
        type="password"
        label="Password"
        placeholder="Your password"
        revealLabel="Show password"
        defaultValue="secret"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByRole('textbox', { name: 'Password' })).toHaveValue('secret');
    rerender(<FormField {...text} type="multiline" label="Note" rows={4} />);
    expect(screen.getByRole('textbox', { name: 'Note' }).tagName).toBe('TEXTAREA');
  });

  it.each(['email', 'password'] as const)(
    'leaves the counter out of the %s type unless it is asked for',
    (type) => {
      type CounterLabel = (length: number, max: number) => string;
      const field = (label?: CounterLabel) =>
        type === 'email' ? (
          <FormField
            type="email"
            label="Field"
            helper="Helper"
            placeholder="Value"
            errorMessages={errorMessages}
            maxLength={254}
            {...(label ? { counterLabel: label } : {})}
            defaultValue="ab"
          />
        ) : (
          <FormField
            type="password"
            label="Field"
            helper="Helper"
            placeholder="Value"
            errorMessages={errorMessages}
            revealLabel="Show password"
            maxLength={254}
            {...(label ? { counterLabel: label } : {})}
            defaultValue="ab"
          />
        );
      const { rerender } = render(field());
      const control = document.getElementById(screen.getByText('Field').getAttribute('for')!)!;
      expect(control).toHaveAttribute('maxlength', '254');
      expect(screen.queryByText('2/254')).toBeNull();
      expect(control).not.toHaveAccessibleDescription(/characters/);
      rerender(field((length, max) => `${length} of ${max} characters`));
      expect(screen.getByText('2/254')).toHaveAttribute('aria-hidden', 'true');
      expect(control).toHaveAccessibleDescription(/2 of 254 characters/);
    },
  );

  it('puts an action beside the control, before the message', () => {
    render(<FormField {...text} action={<button type="button">Add</button>} />);
    const row = screen.getByRole('button', { name: 'Add' }).parentElement!;
    expect(row).toContainElement(screen.getByRole('textbox', { name: 'Habit name' }));
    expect(row).not.toContainElement(screen.getByText('A short name'));
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(/A short name/);
  });

  it('follows a value the product owns', () => {
    render(<FormField {...text} value="Walk" onChange={() => undefined} />);
    expect(screen.getByText('4/40')).toBeInTheDocument();
  });

  it('softens the label and explains a disabled or read-only field', () => {
    render(
      <>
        <FormField {...text} disabled disabledReason="Locked" />
        <FormField {...text} label="Email" readOnly readOnlyReason="From Google" />
      </>,
    );
    expect(screen.getByText('Habit name').className).toContain('text-fg-subtle');
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('readonly');
  });
});
