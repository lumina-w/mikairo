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
  it('is a modal dialog named by what it edits and described by its sentence (WCAG 1.3.1)', () => {
    render(<EditFieldSheet {...base} description="It shows on Today." />);
    const dialog = screen.getByRole('dialog', { name: 'Name' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('It shows on Today.');
  });

  it('saves with Save, the submit button of the form that holds the field (WCAG 1.3.1)', async () => {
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

  it('keeps a blocked Save focusable, says why and does not save (WCAG 4.1.2)', async () => {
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

  it('marks Save busy while the change is written (WCAG 4.1.2)', async () => {
    const onSave = vi.fn();
    render(<EditFieldSheet {...base} onSave={onSave} saving savingReason="Saving your name" />);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(save);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows the banner before the field (WCAG 1.3.2)', () => {
    render(<EditFieldSheet {...base} banner={<p>It changed on another device</p>} />);
    const banner = screen.getByText('It changed on another device');
    const field = screen.getByRole('textbox', { name: 'Name' });
    expect(banner.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('saves with Enter in the field and closes without saving with Escape (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<EditFieldSheet {...base} onSave={onSave} onClose={onClose} />);
    screen.getByRole('textbox', { name: 'Name' }).focus();
    await user.keyboard('{Enter}');
    expect(onSave).toHaveBeenCalledOnce();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stretches each footer action to its share of the row, a blocked one with its reason too (WCAG 1.4.10)', () => {
    render(
      <EditFieldSheet
        {...base}
        saveDisabled
        saveDisabledReason="You are offline. Connect to save."
      />,
    );
    const footer = document.querySelector('[data-part="footer"]');
    expect(footer?.children).toHaveLength(2);
    // A blocked action sits in its Tooltip wrapper, which must fill the share as well.
    for (const action of Array.from(footer?.children ?? [])) expect(action).toHaveClass('w-full');
  });
});
