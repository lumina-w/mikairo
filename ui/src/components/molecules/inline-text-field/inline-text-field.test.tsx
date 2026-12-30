import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { InlineTextField } from '@/components/molecules/inline-text-field';

const base = {
  label: 'New item',
  placeholder: 'Add an item',
  maxLength: 120,
  counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
  tooShortMessage: 'Write a title',
};

describe('InlineTextField', () => {
  it('renders on the server with a name and the counter', () => {
    const html = renderToStaticMarkup(<InlineTextField {...base} onSubmit={() => {}} />);
    expect(html).toContain('aria-label="New item"');
    expect(html).toContain('maxLength="120"');
    expect(html).toContain('0 of 120 characters');
  });

  it('adds several in a row: Enter submits the trimmed text, empties the field, keeps the focus (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<InlineTextField {...base} onSubmit={onSubmit} />);
    const field = screen.getByRole('textbox', { name: 'New item' });
    expect(field).toHaveAccessibleDescription('0 of 120 characters');
    await user.type(field, '  Buy shoes  {Enter}');
    expect(onSubmit).toHaveBeenLastCalledWith('Buy shoes');
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    await user.type(field, 'Book a coach{Enter}');
    expect(onSubmit).toHaveBeenLastCalledWith('Book a coach');
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(field).toHaveAttribute('enterkeyhint', 'enter');
  });

  it('refuses a text shorter than minLength with the message, and clears it on typing (WCAG 3.3.1)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<InlineTextField {...base} minLength={3} onSubmit={onSubmit} />);
    const field = screen.getByRole('textbox', { name: 'New item' });
    await user.type(field, '   {Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Write a title');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('Write a title 3 of 120 characters');
    await user.clear(field);
    await user.type(field, 'ab{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(field, 'c');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('abc');
  });

  it('counts the characters, formatted with the locale, and stops at maxLength', async () => {
    const user = userEvent.setup();
    render(<InlineTextField {...base} maxLength={5} locale="es-CO" onSubmit={() => {}} />);
    const field = screen.getByRole('textbox', { name: 'New item' });
    await user.type(field, 'abcdefgh');
    expect(field).toHaveValue('abcde');
    expect(screen.getByText('5/5')).toHaveAttribute('aria-hidden', 'true');
    expect(field).toHaveAccessibleDescription('5 of 5 characters');
  });

  it('cancels with Escape: add empties the field, and Escape does not reach a parent', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onParentKeyDown = vi.fn();
    render(
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions
      <div onKeyDown={onParentKeyDown}>
        <InlineTextField {...base} onSubmit={() => {}} onCancel={onCancel} />
      </div>,
    );
    const field = screen.getByRole('textbox', { name: 'New item' });
    await user.type(field, 'Draft{Escape}');
    expect(field).toHaveValue('');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onParentKeyDown).not.toHaveBeenCalledWith(expect.objectContaining({ key: 'Escape' }));
  });

  it('renames in place: takes the focus with the text selected, keeps it after Enter', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <InlineTextField
        {...base}
        label="Rename Buy shoes"
        mode="rename"
        saveLabel="Save"
        cancelLabel="Cancel"
        defaultValue="Buy shoes"
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Rename Buy shoes' });
    expect(field).toHaveFocus();
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe('Buy shoes'.length);
    expect(field).toHaveAttribute('enterkeyhint', 'done');
    await user.keyboard('Buy running shoes{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('Buy running shoes');
    expect(field).toHaveValue('Buy running shoes');
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(field).toHaveValue('Buy running shoes');
  });

  it('renames with a save and a cancel button too, for a screen with no Escape key (WCAG 2.5.8)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <InlineTextField
        {...base}
        label="Rename Buy shoes"
        mode="rename"
        saveLabel="Save"
        cancelLabel="Cancel"
        defaultValue="Buy shoes"
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    const cancelButton = screen.getByRole('button', { name: 'Cancel' });
    for (const button of [save, cancelButton]) expect(button.className).toContain('size-tap');
    // The main action is at the far right.
    expect(screen.getAllByRole('button')).toEqual([cancelButton, save]);
    await user.clear(screen.getByRole('textbox', { name: 'Rename Buy shoes' }));
    await user.click(save);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Write a title')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), '  Buy trail shoes ');
    await user.click(save);
    expect(onSubmit).toHaveBeenCalledWith('Buy trail shoes');
    await user.click(cancelButton);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('adds with Enter alone: no save or cancel button', () => {
    render(<InlineTextField {...base} label="New item" onSubmit={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('describes the field by the helper and the counter, then by the product error (WCAG 1.3.1, 3.3.2)', () => {
    const { rerender } = render(
      <InlineTextField {...base} helper="Enter adds it, Esc cancels" onSubmit={() => {}} />,
    );
    const field = screen.getByRole('textbox', { name: 'New item' });
    expect(field).toHaveAccessibleDescription('Enter adds it, Esc cancels 0 of 120 characters');
    expect(field).not.toHaveAttribute('aria-invalid');
    rerender(
      <InlineTextField
        {...base}
        helper="Enter adds it, Esc cancels"
        error="The backlog is full"
        onSubmit={() => {}}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('The backlog is full');
    expect(field).toHaveAttribute('aria-invalid', 'true');
  });

  it('stays focusable but submits nothing while disabled, and says why (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <InlineTextField
        {...base}
        defaultValue="Buy shoes"
        disabled
        disabledReason="You are offline"
        onSubmit={onSubmit}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'New item' });
    expect(field).toHaveAttribute('aria-disabled', 'true');
    expect(field).toHaveAttribute('readonly');
    await user.click(field);
    expect(field).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field).toHaveAccessibleDescription(/You are offline/);
  });

  it('follows a controlled value', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onValueChange = vi.fn();
    function Controlled() {
      const [text, setText] = useState('Start');
      return (
        <InlineTextField
          {...base}
          value={text}
          onValueChange={(next) => {
            onValueChange(next);
            setText(next.toUpperCase());
          }}
          onSubmit={onSubmit}
        />
      );
    }
    render(<Controlled />);
    const field = screen.getByRole('textbox', { name: 'New item' });
    expect(field).toHaveValue('Start');
    await user.type(field, 'x');
    expect(onValueChange).toHaveBeenLastCalledWith('Startx');
    expect(field).toHaveValue('STARTX');
    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('STARTX');
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(field).toHaveValue('');
  });
});
