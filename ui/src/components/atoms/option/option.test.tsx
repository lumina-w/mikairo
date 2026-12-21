import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Languages } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { Option } from '@/components/atoms/option';

function inListbox(children: React.ReactNode) {
  return (
    <div role="listbox" aria-label="Week start">
      {children}
    </div>
  );
}

describe('Option', () => {
  it('is an option named by its label, not tabbable, with aria-selected', async () => {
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

  it('marks the chosen option with a check mark and a semibold label, not colour alone', () => {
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

  it('reads its description and, when disabled, its reason in its name, and ignores clicks', async () => {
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

  it('draws a decorative icon and sets the height of each size', () => {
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
});
