import * as RadioGroup from '@radix-ui/react-radio-group';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Label } from '@/components/atoms/label';
import { Radio } from '@/components/atoms/radio';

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
  it('is a radio named by its aria-label or its label, inside a named group', () => {
    render(<Intent />);
    expect(screen.getByRole('radiogroup', { name: 'What do you want to do?' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Build habits' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Quit habits' })).not.toBeChecked();
  });

  it('keeps a 44 px hit area and draws a dot once checked, not colour alone', () => {
    render(<Intent />);
    const build = screen.getByRole('radio', { name: 'Build habits' });
    expect(build.className).toContain('before:size-tap');
    expect(build.querySelector('[data-part="dot"]')).not.toBeNull();
    const quit = screen.getByRole('radio', { name: 'Quit habits' });
    expect(quit.querySelector('[data-part="dot"]')).toBeNull();
  });

  it('selects with the arrow keys and the pointer, with one tab stop', async () => {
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

  it('marks itself invalid with the danger border, kept under the pointer', () => {
    render(<Intent invalid />);
    const build = screen.getByRole('radio', { name: 'Build habits' });
    expect(build).toHaveAttribute('aria-invalid', 'true');
    expect(build.className).toContain('border-danger');
    expect(build.className).not.toContain('hover:border-fg-subtle');
  });

  it('stays focusable but unselectable when disabled, and says why', async () => {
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
});
