import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LabelPicker } from '@/components/molecules/label-picker';

const base = {
  addLabel: 'Add',
  addingReason: 'Adding the label',
  cancelLabel: 'Cancel',
  createLabel: 'New label',
  label: 'Label',
  labels: [
    { id: 'mornings', name: 'Mornings' },
    { id: 'family', name: 'Family' },
  ],
  nameField: {
    counterLabel: (length: number, maxLength: number) => `${length} of ${maxLength} characters`,
    errorMessages: { valueMissing: 'Write a name for the label' },
    helper: 'Letters and spaces, up to 30.',
    label: 'Label name',
    placeholder: 'Weekends',
  },
  noneLabel: 'None',
  onCreate: () => undefined,
};

type Props = ComponentProps<typeof LabelPicker>;
const setup = (props: Partial<Props> = {}) =>
  render(<LabelPicker {...base} {...(props as object)} />);

describe('LabelPicker', () => {
  it('lists the labels after a None chip in a named group, each pressed or not (WCAG 1.3.1, 4.1.2)', () => {
    setup();
    const group = screen.getByRole('group', { name: 'Label' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'None' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Mornings' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('reports the chosen label and null for None', async () => {
    const onValueChange = vi.fn();
    setup({ defaultValue: 'family', onValueChange });
    await userEvent.click(screen.getByRole('button', { name: 'Mornings' }));
    expect(onValueChange).toHaveBeenLastCalledWith('mornings');
    await userEvent.click(screen.getByRole('button', { name: 'None' }));
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it('opens the name field, focuses it and creates the trimmed name with Add', async () => {
    const onCreate = vi.fn();
    const onCreateOpenChange = vi.fn();
    setup({ onCreate, onCreateOpenChange });
    await userEvent.click(screen.getByRole('button', { name: 'New label' }));
    expect(onCreateOpenChange).toHaveBeenLastCalledWith(true);
    const field = screen.getByRole('textbox', { name: 'Label name' });
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('maxlength', '30');
    await userEvent.type(field, '  Weekends ');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onCreate).toHaveBeenCalledWith('Weekends');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onCreateOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('button', { name: 'New label' })).toHaveFocus();
  });

  it('puts Cancel and Add in the row of the field, in place of the chips', async () => {
    setup();
    const create = screen.getByRole('button', { name: 'New label' });
    expect(screen.getByRole('group', { name: 'Label' })).toContainElement(create);
    await userEvent.click(create);
    expect(screen.queryByRole('group', { name: 'Label' })).not.toBeInTheDocument();
    const row = screen.getByRole('textbox').closest('[data-part="control-row"]');
    expect(row).toContainElement(screen.getByRole('button', { name: 'Cancel' }));
    expect(row).toContainElement(screen.getByRole('button', { name: 'Add' }));
  });

  it('creates with Enter, keeps the field open when onCreate answers false and closes with Escape (WCAG 2.1.1, 2.4.3)', async () => {
    const onCreate = vi.fn().mockResolvedValue(false);
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <LabelPicker {...base} onCreate={onCreate} />
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'New label' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Label name' }), 'Family{Enter}');
    expect(onCreate).toHaveBeenCalledWith('Family');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Label name' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New label' })).toHaveFocus();
  });

  it('asks for a name when Add finds the field empty (WCAG 3.3.1)', async () => {
    const onCreate = vi.fn();
    setup({ onCreate, defaultCreateOpen: true });
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onCreate).not.toHaveBeenCalled();
    const field = screen.getByRole('textbox', { name: 'Label name' });
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription(
      expect.stringContaining('Write a name for the label'),
    );
  });

  it('shows the server error and offers the existing label of a taken name (WCAG 3.3.3)', async () => {
    const onValueChange = vi.fn();
    setup({
      createError: 'You already have a label with that name.',
      defaultCreateOpen: true,
      defaultName: 'mornings',
      existing: { actionLabel: 'Use Mornings', id: 'mornings' },
      onValueChange,
    });
    expect(screen.getByRole('textbox', { name: 'Label name' })).toHaveAccessibleDescription(
      expect.stringContaining('You already have a label with that name.'),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Use Mornings' }));
    expect(onValueChange).toHaveBeenCalledWith('mornings');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mornings' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('blocks Add with its reason while the label is created', async () => {
    const onCreate = vi.fn(() => new Promise<void>(() => undefined));
    setup({ onCreate, defaultCreateOpen: true, defaultName: 'Weekends' });
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    // The loading button is wrapped in its Tooltip, so it is a new element.
    const add = screen.getByRole('button', { name: 'Add' });
    await userEvent.click(add);
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(add).toHaveAttribute('aria-busy', 'true');
    expect(add).toHaveAccessibleDescription('Adding the label');
  });

  it('keeps New label focusable at the limit and says why', async () => {
    setup({ createDisabled: true, createDisabledReason: 'You have 50 labels.' });
    const create = screen.getByRole('button', { name: 'New label' });
    expect(create).toHaveAttribute('aria-disabled', 'true');
    expect(create).toHaveAccessibleDescription('You have 50 labels.');
    await userEvent.click(create);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
