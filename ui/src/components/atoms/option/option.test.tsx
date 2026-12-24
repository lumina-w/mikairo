import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Languages } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { Option } from '@/components/atoms/option';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

function inListbox(children: React.ReactNode) {
  return (
    <div role="listbox" aria-label="Week start">
      {children}
    </div>
  );
}

describe('Option', () => {
  it('is an option named by its label, not tabbable, with aria-selected (WCAG 4.1.2)', async () => {
    render(
      inListbox(
        <>
          <Option id="mon" value="monday" selected>
            Monday
          </Option>
          <Option id="sun" value="sunday">
            Sunday
          </Option>
        </>,
      ),
    );
    expect(screen.getByRole('option', { name: 'Monday' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Sunday' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(screen.getByRole('option', { name: 'Monday' })).not.toHaveAttribute('tabindex');
    await userEvent.tab();
    expect(document.body).toHaveFocus();
  });

  it('marks the chosen option with a check mark and a semibold label, not colour alone (WCAG 1.4.1)', () => {
    render(
      inListbox(
        <Option id="mon" value="monday" selected>
          Monday
        </Option>,
      ),
    );
    const option = screen.getByRole('option', { name: 'Monday' });
    expect(option.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('Monday').className).toContain(
      'font-(weight:--mk-font-weight-semibold)',
    );
  });

  it('reports its value on click and shows the active row', async () => {
    const onSelect = vi.fn();
    render(
      inListbox(
        <Option id="sun" value="sunday" active onSelect={onSelect}>
          Sunday
        </Option>,
      ),
    );
    const option = screen.getByRole('option', { name: 'Sunday' });
    expect(option).toHaveAttribute('data-active', 'true');
    expect(option.className).toContain('bg-action-subtle');
    await userEvent.click(option);
    expect(onSelect).toHaveBeenCalledWith('sunday');
  });

  it('reads its description and, when disabled, its reason in its name, and ignores clicks (WCAG 1.3.1, 2.5.3, 4.1.2)', async () => {
    const onSelect = vi.fn();
    render(
      inListbox(
        <Option
          id="bog"
          value="America/Bogota"
          description="UTC-5"
          disabled
          disabledReason="Not available yet"
          onSelect={onSelect}
        >
          Bogotá
        </Option>,
      ),
    );
    // The whole visible text names the option, as WCAG 2.5.3 Label in Name asks.
    const option = screen.getByRole('option', { name: /^Bogotá\s*UTC-5\s*Not available yet$/ });
    expect(option).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(option);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('shows the disabled reason only in a tooltip, open while the keyboard is on the row', () => {
    const { rerender } = render(
      inListbox(
        <Option id="sat" value="saturday" disabled disabledReason="Not available yet">
          Saturday
        </Option>,
      ),
    );
    expect(document.querySelector('[data-side]')).toBeNull();
    rerender(
      inListbox(
        <Option id="sat" value="saturday" disabled disabledReason="Not available yet" active>
          Saturday
        </Option>,
      ),
    );
    expect(document.querySelector('[data-side]')).toHaveTextContent('Not available yet');
    expect(screen.getByRole('option')).toHaveClass('bg-surface-sunken');
  });

  it('draws a decorative icon, keeps its lang and sets the 44 px or taller height of each size (WCAG 2.5.8, 3.1.2)', () => {
    const { rerender } = render(
      inListbox(
        <Option id="es" value="es" icon={Languages} lang="es">
          Español
        </Option>,
      ),
    );
    const option = screen.getByRole('option', { name: 'Español' });
    expect(option).toHaveAttribute('lang', 'es');
    expect(option.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(option.className).toContain('min-h-(--mk-size-control-lg)');
    rerender(
      inListbox(
        <Option id="es" value="es" size="sm">
          Español
        </Option>,
      ),
    );
    expect(screen.getByRole('option').className).toContain('min-h-(--mk-size-control-md)');
  });

  it('keeps its label and description at 4.5:1 on every row fill, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const role of ['fg', 'fg-muted'] as const)
        for (const fill of ['surface', 'surface-sunken', 'action-subtle'] as const)
          expect(
            contrastRatio(tokens.color[mode][role], tokens.color[mode][fill]),
            `${role} on ${fill} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
  });
});
