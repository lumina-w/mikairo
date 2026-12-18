import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Textarea } from '@/components/atoms/textarea';

describe('Textarea', () => {
  it('renders on the server as a three-line textarea with its placeholder', () => {
    const html = renderToStaticMarkup(<Textarea aria-label="Note" placeholder="A note" />);
    expect(html).toContain('<textarea');
    expect(html).toContain('rows="3"');
    expect(html).toContain('placeholder="A note"');
  });

  it('takes typing over several lines and keeps the control height as its minimum', async () => {
    render(<Textarea aria-label="Note" placeholder="A note" rows={5} />);
    const box = screen.getByRole('textbox', { name: 'Note' });
    await userEvent.type(box, 'One{enter}Two');
    expect(box).toHaveValue('One\nTwo');
    expect(box).toHaveAttribute('rows', '5');
    expect(box).toHaveClass('min-h-control-md', 'resize-y');
  });

  it('marks itself invalid', () => {
    render(<Textarea aria-label="Note" placeholder="A note" invalid />);
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('textbox')).toHaveClass('border-danger');
  });

  it('stays focusable when disabled or read-only and says why', async () => {
    render(
      <>
        <Textarea aria-label="Disabled" placeholder="A note" disabled disabledReason="Locked" />
        <Textarea aria-label="Read only" placeholder="A note" readOnly readOnlyReason="Synced" />
      </>,
    );
    const disabled = screen.getByRole('textbox', { name: 'Disabled' });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveAttribute('readonly');
    await userEvent.tab();
    expect(disabled).toHaveFocus();
    expect(disabled).toHaveAccessibleDescription('Locked');
    await userEvent.type(disabled, 'x');
    expect(disabled).toHaveValue('');
    expect(screen.getByRole('textbox', { name: 'Read only' })).toHaveAttribute('readonly');
  });
});
