import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from '@/components/atoms/switch';

describe('Switch', () => {
  it('renders on the server as a switch button, off by default', () => {
    const html = renderToStaticMarkup(<Switch label="Reminders" />);
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="false"');
  });

  it('is named by its visible label and toggles with the pointer, Space and Enter', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch label="Reminders" onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole('switch', { name: 'Reminders' });
    expect(screen.getByText('Reminders').tagName).toBe('LABEL');
    expect(control).toHaveAttribute('aria-checked', 'false');
    await user.click(control);
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    await user.keyboard(' ');
    expect(control).toHaveAttribute('aria-checked', 'false');
    await user.keyboard('{Enter}');
    expect(control).toHaveAttribute('aria-checked', 'true');
  });

  it('toggles when its visible label is clicked', async () => {
    const user = userEvent.setup();
    render(<Switch label="Link to the block" />);
    await user.click(screen.getByText('Link to the block'));
    expect(screen.getByRole('switch', { name: 'Link to the block' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('names itself with aria-label and shows no text when the label is hidden', () => {
    render(<Switch label="Reminders" hideLabel defaultChecked />);
    const control = screen.getByRole('switch', { name: 'Reminders' });
    expect(control).toHaveAttribute('aria-label', 'Reminders');
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText('Reminders')).toBeNull();
  });

  it('follows a controlled value and only reports the change', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch label="Reminders" checked={false} onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole('switch', { name: 'Reminders' });
    await user.click(control);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(control).toHaveAttribute('aria-checked', 'false');
  });

  it('stays focusable but unchangeable when disabled, and gives its reason', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <Switch
        label="Google Fit"
        disabled
        disabledReason="Not available yet"
        onCheckedChange={onCheckedChange}
      />,
    );
    const control = screen.getByRole('switch', { name: 'Google Fit' });
    expect(control).toHaveAttribute('aria-disabled', 'true');
    expect(control).not.toBeDisabled();
    expect(control).toHaveAccessibleDescription('Not available yet');
    expect(control.className).toContain('opacity-(--mk-opacity-disabled)');
    expect(screen.getByText('Google Fit').className).toContain('text-fg-subtle');
    await user.tab();
    expect(control).toHaveFocus();
    expect(await screen.findByText('Not available yet', { selector: '[data-side]' })).toBeVisible();
    await user.keyboard(' ');
    await user.click(control);
    await user.click(screen.getByText('Google Fit'));
    expect(control).toHaveAttribute('aria-checked', 'false');
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('keeps a 44 px tall hit area around the 44 by 26 track and moves the thumb when on', () => {
    render(<Switch label="Reminders" defaultChecked />);
    const control = screen.getByRole('switch', { name: 'Reminders' });
    for (const name of [
      'h-(--mk-size-switch-height)',
      'w-tap',
      'before:h-tap',
      'bg-border-control',
    ])
      expect(control.className).toContain(name);
    expect(control).toHaveAttribute('data-state', 'checked');
    const thumb = control.querySelector('span') as HTMLElement;
    expect(thumb).toHaveAttribute('data-state', 'checked');
    expect(thumb.className).toContain('size-(--mk-size-switch-thumb)');
    expect(thumb.className).toContain('data-[state=checked]:translate-x-');
    expect(thumb.className).toContain('motion-reduce:transition-none');
  });

  it('keeps a visible track and thumb in forced colors', () => {
    render(<Switch label="Reminders" />);
    const control = screen.getByRole('switch', { name: 'Reminders' });
    expect(control.className).toContain('forced-colors:border-[CanvasText]');
    expect((control.querySelector('span') as HTMLElement).className).toContain(
      'forced-colors:bg-[CanvasText]',
    );
  });

  it('adds its own description to a description the product passes', () => {
    render(
      <>
        <p id="help">Reminders arrive at the times you chose.</p>
        <Switch label="Reminders" aria-describedby="help" />
      </>,
    );
    expect(screen.getByRole('switch', { name: 'Reminders' })).toHaveAccessibleDescription(
      'Reminders arrive at the times you chose.',
    );
  });

  it('sends its value with the form while on', () => {
    const { container } = render(
      <form>
        <Switch label="Reminders" name="reminders" value="yes" defaultChecked required />
      </form>,
    );
    expect(screen.getByRole('switch', { name: 'Reminders' })).toHaveAttribute(
      'aria-required',
      'true',
    );
    const data = new FormData(container.querySelector('form') as HTMLFormElement);
    expect(data.get('reminders')).toBe('yes');
  });
});
