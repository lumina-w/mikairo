import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListChecks, Target } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { DeletionSheet, type DeletionSheetProps } from '@/components/organisms/deletion-sheet';

const base: DeletionSheetProps = {
  open: true,
  title: 'Delete your account?',
  description: 'It closes now and is deleted for good after 7 days.',
  closeLabel: 'Close',
  items: [
    { icon: ListChecks, title: 'Habits and logs', description: 'Every habit and log.' },
    { icon: Target, title: 'Goals', description: 'Your goals and readings.' },
  ],
  deleteLabel: 'Delete account',
  cancelLabel: 'Keep my account',
  onClose: () => undefined,
  onDelete: () => undefined,
  children: <input aria-label="Your email" />,
};

describe('DeletionSheet', () => {
  it('is a modal dialog named by its title and described by what happens (WCAG 1.3.1)', () => {
    render(<DeletionSheet {...base} />);
    const dialog = screen.getByRole('dialog', { name: 'Delete your account?' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription(
      'It closes now and is deleted for good after 7 days.',
    );
  });

  it('lists what is deleted before the confirmation fields (WCAG 1.3.1, 1.3.2)', () => {
    render(<DeletionSheet {...base} />);
    const list = screen.getByRole('list');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    const email = screen.getByRole('textbox', { name: 'Your email' });
    expect(list.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('offers to export first, without deleting', async () => {
    const onClick = vi.fn();
    const onDelete = vi.fn();
    render(
      <DeletionSheet
        {...base}
        onDelete={onDelete}
        exportFirst={{ label: 'Export first', onClick }}
      />,
    );
    const exportFirst = screen.getByRole('button', { name: 'Export first' });
    expect(exportFirst).toHaveAttribute('type', 'button');
    await userEvent.click(exportFirst);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('deletes with Delete, the submit button of the form that holds the fields', async () => {
    const onDelete = vi.fn();
    render(<DeletionSheet {...base} onDelete={onDelete} />);
    const remove = screen.getByRole<HTMLButtonElement>('button', { name: 'Delete account' });
    const email = screen.getByRole<HTMLInputElement>('textbox', { name: 'Your email' });
    expect(remove).toHaveAttribute('type', 'submit');
    expect(remove.form).not.toBeNull();
    expect(remove.form).toBe(email.form);
    await userEvent.click(remove);
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('keeps the account with Keep and with Escape', async () => {
    const onClose = vi.fn();
    render(<DeletionSheet {...base} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Keep my account' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps a blocked Delete focusable, says why and does not delete (WCAG 3.3.4, 4.1.2)', async () => {
    const onDelete = vi.fn();
    render(
      <DeletionSheet
        {...base}
        onDelete={onDelete}
        deleteDisabled
        deleteDisabledReason="Type your email to confirm"
      />,
    );
    const remove = screen.getByRole('button', { name: 'Delete account' });
    expect(remove).toHaveAttribute('aria-disabled', 'true');
    expect(remove).toHaveAccessibleDescription('Type your email to confirm');
    await userEvent.click(remove);
    fireEvent.submit(screen.getByRole<HTMLInputElement>('textbox', { name: 'Your email' }).form!);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('marks Delete busy while the account is closed (WCAG 4.1.2)', async () => {
    const onDelete = vi.fn();
    render(
      <DeletionSheet
        {...base}
        onDelete={onDelete}
        deleting
        deletingReason="Deleting your account"
      />,
    );
    const remove = screen.getByRole('button', { name: 'Delete account' });
    expect(remove).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(remove);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('stretches each footer action to its share of the row, a blocked one with its reason too (WCAG 1.4.10)', () => {
    render(
      <DeletionSheet {...base} deleteDisabled deleteDisabledReason="Type your email to confirm" />,
    );
    const footer = document.querySelector('[data-part="footer"]');
    expect(footer?.children).toHaveLength(2);
    // A blocked action sits in its Tooltip wrapper, which must fill the share as well.
    for (const action of Array.from(footer?.children ?? [])) expect(action).toHaveClass('w-full');
  });
});
