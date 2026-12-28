import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  SectionDialog,
  type SectionDialogEdit,
  type SectionDialogMode,
} from '@/components/organisms/section-dialog';

const facts = [
  { label: 'Name', value: 'Ana Torres' },
  { label: 'Email', value: 'ana@example.com' },
];

function Harness({
  onSave = () => undefined,
  onClose = () => undefined,
  savingReason,
  saveDisabledReason,
}: {
  onSave?: () => void;
  onClose?: () => void;
  savingReason?: string;
  saveDisabledReason?: string;
}) {
  const [mode, setMode] = useState<SectionDialogMode>('view');
  const edit: SectionDialogEdit = {
    title: 'Edit profile',
    editLabel: 'Edit',
    saveLabel: 'Save',
    cancelLabel: 'Cancel',
    onEdit: () => setMode('edit'),
    onCancel: () => setMode('view'),
    onSave,
    ...(savingReason ? { savingReason } : {}),
    ...(saveDisabledReason ? { saveDisabledReason } : {}),
    children: (
      <>
        <input aria-label="Name" />
        <input aria-label="Email" />
      </>
    ),
  };
  return (
    <SectionDialog
      open
      title="Profile"
      closeLabel="Close"
      onClose={onClose}
      media={<span>Photo</span>}
      facts={facts}
      details={<p>Two habits to start</p>}
      mode={mode}
      edit={edit}
    />
  );
}

describe('SectionDialog', () => {
  it('opens read only, each field a term with its value (WCAG 1.3.1)', () => {
    render(<Harness />);
    const dialog = screen.getByRole('dialog', { name: 'Profile' });
    expect(
      within(dialog)
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual(['Name', 'Email']);
    expect(within(dialog).getAllByRole('definition')[1]).toHaveTextContent('ana@example.com');
    expect(within(dialog).getByText('Photo')).toBeInTheDocument();
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('turns the same dialog into one form with every field, and Cancel goes back (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = screen.getByRole('dialog');
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('dialog', { name: 'Edit profile' })).toBe(dialog);
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(2);
    expect(within(dialog).queryByRole('term')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog', { name: 'Profile' })).toBe(dialog);
  });

  it('keeps the focus inside when the mode changes (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = screen.getByRole('dialog');
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await vi.waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await vi.waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  });

  it('saves every field once from the button and from Enter (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Harness onSave={onSave} />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    await user.type(screen.getByRole('textbox', { name: 'Email' }), '{Enter}');
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('cannot be saved again nor closed while it saves', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<Harness onSave={onSave} onClose={onClose} savingReason="Saving your profile" />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), '{Enter}');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
  });

  it('blocks only Save, and Enter, while it cannot be saved', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Harness onSave={onSave} saveDisabledReason="Only online" />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true');
    await user.type(screen.getByRole('textbox', { name: 'Name' }), '{Enter}');
    expect(onSave).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog', { name: 'Profile' })).toBeInTheDocument();
  });

  it('shows the details under the facts only while reading', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText('Two habits to start')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.queryByText('Two habits to start')).not.toBeInTheDocument();
  });

  it('has no actions without a form, even in edit mode', () => {
    render(
      <SectionDialog
        open
        mode="edit"
        title="Profile"
        closeLabel="Close"
        onClose={() => undefined}
        facts={facts}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getAllByRole('term')).toHaveLength(2);
  });

  it('shows the actions of a detail with no form', async () => {
    const onSelect = vi.fn();
    render(
      <SectionDialog
        open
        title="Lost streak"
        closeLabel="Close"
        onClose={() => undefined}
        facts={facts}
        actions={[{ variant: 'primary', icon: ArrowRight, label: 'See the habit', onSelect }]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'See the habit' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
