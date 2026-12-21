import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EditFieldSheet, type EditFieldSheetProps } from '@/components/organisms/edit-field-sheet';

const base: EditFieldSheetProps = {
  open: true,
  title: 'Name',
  closeLabel: 'Close',
  saveLabel: 'Save',
  cancelLabel: 'Cancel',
  onClose: () => undefined,
  onSave: () => undefined,
  children: <input aria-label="Name" defaultValue="Ana" />,
};

describe('EditFieldSheet', () => {
  it('is a modal dialog named by what it edits and described by its sentence', () => {
    render(<EditFieldSheet {...base} description="It shows on Today." />);
    const dialog = screen.getByRole('dialog', { name: 'Name' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('It shows on Today.');
  });

  it('saves with Save, the submit button of the form that holds the field', async () => {
    const onSave = vi.fn();
    render(<EditFieldSheet {...base} onSave={onSave} />);
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' });
    expect(save).toHaveAttribute('type', 'submit');
    expect(save.form).not.toBeNull();
    expect(save.form).toBe(field.form);
    await userEvent.click(save);
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('closes without saving with Cancel and with Escape', async () => {
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(<EditFieldSheet {...base} onClose={onClose} onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps a blocked Save focusable, says why and does not save', async () => {
    const onSave = vi.fn();
    render(
      <EditFieldSheet
        {...base}
        onSave={onSave}
        saveDisabled
        saveDisabledReason="You are offline. Connect to save."
      />,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveAccessibleDescription('You are offline. Connect to save.');
    await userEvent.click(save);
    fireEvent.submit(screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).form!);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('marks Save busy while the change is written', async () => {
    const onSave = vi.fn();
    render(<EditFieldSheet {...base} onSave={onSave} saving savingReason="Saving your name" />);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(save);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows the banner before the field', () => {
    render(<EditFieldSheet {...base} banner={<p>It changed on another device</p>} />);
    const banner = screen.getByText('It changed on another device');
    const field = screen.getByRole('textbox', { name: 'Name' });
    expect(banner.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
