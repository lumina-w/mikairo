import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Textarea } from '@/components/atoms/textarea';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Textarea', () => {
  it('renders on the server as a three-line textarea with its placeholder (WCAG 4.1.2)', () => {
    const html = renderToStaticMarkup(<Textarea aria-label="Note" placeholder="A note" />);
    expect(html).toContain('<textarea');
    expect(html).toContain('rows="3"');
    expect(html).toContain('placeholder="A note"');
  });

  it('takes typing over several lines and keeps the control height as its minimum (WCAG 2.1.1, 2.5.8)', async () => {
    render(<Textarea aria-label="Note" placeholder="A note" rows={5} />);
    const box = screen.getByRole('textbox', { name: 'Note' });
    await userEvent.type(box, 'One{enter}Two');
    expect(box).toHaveValue('One\nTwo');
    expect(box).toHaveAttribute('rows', '5');
    expect(box).toHaveClass('min-h-control-md', 'resize-y');
  });

  it('marks itself invalid (WCAG 1.4.1, 3.3.1, 4.1.2)', () => {
    render(<Textarea aria-label="Note" placeholder="A note" invalid />);
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('textbox')).toHaveClass('border-danger');
  });

  it('stays focusable when disabled or read-only and says why (WCAG 4.1.2)', async () => {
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

  it('draws the shared focus outline (WCAG 2.4.7)', () => {
    render(<Textarea aria-label="Note" placeholder="A note" />);
    const box = screen.getByRole('textbox', { name: 'Note' });
    expect(box.className).toContain('focus-visible:outline-action');
    expect(box.className).not.toContain('outline-none');
  });

  it('keeps its border at 3:1 on every surface it sits on, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      for (const fill of ['bg', 'surface', 'surface-sunken'] as const)
        expect(
          contrastRatio(c['border-control'], c[fill]),
          `on ${fill} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c.danger, c.surface)).toBeGreaterThanOrEqual(3);
    }
  });

  it('closes the reason of a disabled textarea with Escape (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Note" placeholder="A note" disabled disabledReason="Locked" />);
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveFocus();
    expect(await screen.findByText('Locked', { selector: '[data-side]' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Locked', { selector: '[data-side]' })).toBeNull();
  });
});
