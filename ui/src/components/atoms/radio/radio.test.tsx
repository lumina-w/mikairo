import * as RadioGroup from '@radix-ui/react-radio-group';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Label } from '@/components/atoms/label';
import { Radio } from '@/components/atoms/radio';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

function Intent({ disabledBoth = false, invalid = false }) {
  return (
    <RadioGroup.Root aria-label="What do you want to do?" defaultValue="build">
      <Radio value="build" aria-label="Build habits" invalid={invalid} />
      <Radio value="quit" id="quit" invalid={invalid} />
      <Label htmlFor="quit">Quit habits</Label>
      {disabledBoth ? (
        <Radio value="both" aria-label="Both" disabled disabledReason="Not available yet" />
      ) : (
        <Radio value="both" aria-label="Both" />
      )}
    </RadioGroup.Root>
  );
}

describe('Radio', () => {
  it('is a radio named by its aria-label or its label, inside a named group (WCAG 1.3.1, 4.1.2)', () => {
    render(<Intent />);
    expect(screen.getByRole('radiogroup', { name: 'What do you want to do?' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Build habits' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Quit habits' })).not.toBeChecked();
  });

  it('keeps a 44 px hit area and draws a dot once checked, not colour alone (WCAG 1.4.1, 2.5.8)', () => {
    render(<Intent />);
    const build = screen.getByRole('radio', { name: 'Build habits' });
    expect(build.className).toContain('before:size-tap');
    expect(build.querySelector('[data-part="dot"]')).not.toBeNull();
    const quit = screen.getByRole('radio', { name: 'Quit habits' });
    expect(quit.querySelector('[data-part="dot"]')).toBeNull();
  });

  it('selects with the arrow keys and the pointer, with one tab stop (WCAG 2.1.1)', async () => {
    render(<Intent />);
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Build habits' })).toHaveFocus();
    // Radix moves focus after the keydown and selects while the key is still down, as in a browser.
    await userEvent.keyboard('{ArrowDown>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Quit habits' })).toHaveFocus());
    await userEvent.keyboard('{/ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Quit habits' })).toBeChecked();
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Both' })).not.toHaveFocus();
    await userEvent.click(screen.getByRole('radio', { name: 'Both' }));
    expect(screen.getByRole('radio', { name: 'Both' })).toBeChecked();
  });

  it('marks itself invalid with the danger border, kept under the pointer (WCAG 1.4.1, 4.1.2)', () => {
    render(<Intent invalid />);
    const build = screen.getByRole('radio', { name: 'Build habits' });
    expect(build).toHaveAttribute('aria-invalid', 'true');
    expect(build.className).toContain('border-danger');
    expect(build.className).not.toContain('hover:border-fg-subtle');
  });

  it('stays focusable but unselectable when disabled, and says why (WCAG 2.1.1, 4.1.2)', async () => {
    render(<Intent disabledBoth />);
    const both = screen.getByRole('radio', { name: 'Both' });
    expect(both).toHaveAttribute('aria-disabled', 'true');
    expect(both).not.toBeDisabled();
    expect(both).toHaveAccessibleDescription('Not available yet');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowUp>}');
    await waitFor(() => expect(both).toHaveFocus());
    await userEvent.keyboard('{/ArrowUp}');
    expect(both).not.toBeChecked();
    await userEvent.click(both);
    expect(both).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Build habits' })).toBeChecked();
  });

  it('adds the described text to the reason of a disabled radio', () => {
    render(
      <RadioGroup.Root aria-label="What do you want to do?">
        <Radio value="build" aria-label="Build habits" aria-describedby="build-hint" />
        <Radio
          value="both"
          aria-label="Both"
          aria-describedby="both-hint"
          disabled
          disabledReason="Not available yet"
        />
        <span id="build-hint">Start new routines</span>
        <span id="both-hint">Build and quit at once</span>
      </RadioGroup.Root>,
    );
    expect(screen.getByRole('radio', { name: 'Build habits' })).toHaveAccessibleDescription(
      'Start new routines',
    );
    expect(screen.getByRole('radio', { name: 'Both' })).toHaveAccessibleDescription(
      'Build and quit at once Not available yet',
    );
  });

  it('keeps the base focus outline on the circle, also when disabled (WCAG 2.4.7)', async () => {
    render(<Intent disabledBoth />);
    await userEvent.tab();
    const build = screen.getByRole('radio', { name: 'Build habits' });
    expect(build).toHaveFocus();
    for (const radio of screen.getAllByRole('radio'))
      expect(radio.className).not.toMatch(/outline-(none|0|hidden)/);
  });

  it('keeps the border and the dot at 3:1 against their fills, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      for (const fill of [c.bg, c.surface])
        expect(contrastRatio(c['border-control'], fill)).toBeGreaterThanOrEqual(3);
      for (const role of ['action', 'danger'] as const)
        expect(contrastRatio(c[role], c.surface), `${role} in ${mode}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('closes the reason with Escape and keeps the focus on the radio (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <RadioGroup.Root aria-label="What do you want to do?">
        <Radio value="both" aria-label="Both" disabled disabledReason="Not available yet" />
      </RadioGroup.Root>,
    );
    await user.tab();
    const both = screen.getByRole('radio', { name: 'Both' });
    expect(both).toHaveFocus();
    expect(await screen.findByText('Not available yet', { selector: '[data-side]' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Not available yet', { selector: '[data-side]' })).toBeNull();
    expect(both).toHaveFocus();
  });
});
