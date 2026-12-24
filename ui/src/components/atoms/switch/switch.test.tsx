import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from '@/components/atoms/switch';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Switch', () => {
  it('renders on the server as a switch button, off by default (WCAG 4.1.2)', () => {
    const html = renderToStaticMarkup(<Switch label="Reminders" />);
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="false"');
  });

  it('is named by its visible label and toggles with the pointer, Space and Enter (WCAG 1.3.1, 2.1.1, 4.1.2)', async () => {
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

  it('toggles when its visible label is clicked (WCAG 1.3.1, 2.5.8)', async () => {
    const user = userEvent.setup();
    render(<Switch label="Link to the block" />);
    await user.click(screen.getByText('Link to the block'));
    expect(screen.getByRole('switch', { name: 'Link to the block' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('names itself with aria-label and shows no text when the label is hidden (WCAG 4.1.2)', () => {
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

  it('stays focusable but unchangeable when disabled, and gives its reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <Switch
        label="Focus phase alerts"
        disabled
        disabledReason="Not available offline"
        onCheckedChange={onCheckedChange}
      />,
    );
    const control = screen.getByRole('switch', { name: 'Focus phase alerts' });
    expect(control).toHaveAttribute('aria-disabled', 'true');
    expect(control).not.toBeDisabled();
    expect(control).toHaveAccessibleDescription('Not available offline');
    expect(control.className).toContain('opacity-(--mk-opacity-disabled)');
    expect(screen.getByText('Focus phase alerts').className).toContain('text-fg-subtle');
    await user.tab();
    expect(control).toHaveFocus();
    expect(
      await screen.findByText('Not available offline', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard(' ');
    await user.click(control);
    await user.click(screen.getByText('Focus phase alerts'));
    expect(control).toHaveAttribute('aria-checked', 'false');
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('keeps a 44 px tall hit area around the 44 by 26 track and moves the thumb when on (WCAG 1.4.1, 2.3.3, 2.5.8)', () => {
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

  it('draws the shared focus outline on the track (WCAG 2.4.7)', () => {
    render(<Switch label="Reminders" />);
    const control = screen.getByRole('switch', { name: 'Reminders' });
    expect(control.className).toContain('focus-visible:outline-action');
    expect(control.className).not.toContain('outline-none');
  });

  it('keeps the off and on tracks at 3:1 on the page and the surface, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      for (const track of ['border-control', 'action'] as const)
        for (const fill of [c.bg, c.surface])
          expect(contrastRatio(c[track], fill), `${track} in ${mode}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('closes the reason of a disabled switch with Escape (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(<Switch label="Focus phase alerts" disabled disabledReason="Not available offline" />);
    await user.tab();
    expect(screen.getByRole('switch', { name: 'Focus phase alerts' })).toHaveFocus();
    expect(
      await screen.findByText('Not available offline', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Not available offline', { selector: '[data-side]' })).toBeNull();
  });

  it('the thumb keeps 3:1 against its track in both themes, on and off (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      for (const track of ['border-control', 'fg-subtle', 'action', 'action-hover'] as const)
        expect(
          contrastRatio(c['switch-thumb'], c[track]),
          `thumb on ${track} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
    }
  });
});
