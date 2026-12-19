import * as RadioGroup from '@radix-ui/react-radio-group';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Segment } from '@/components/atoms/segment';

describe('Segment', () => {
  it('is a radio of the group around it, named by its label', () => {
    render(
      <RadioGroup.Root aria-label="Period">
        <Segment value="week">Week</Segment>
      </RadioGroup.Root>,
    );
    const segment = screen.getByRole('radio', { name: 'Week' });
    expect(segment).not.toBeChecked();
    expect(segment).toHaveAttribute('data-state', 'unchecked');
  });

  it('is raised with a border, not only colour, when selected', () => {
    render(
      <RadioGroup.Root aria-label="Period" value="week">
        <Segment value="week">Week</Segment>
      </RadioGroup.Root>,
    );
    const segment = screen.getByRole('radio', { name: 'Week' });
    expect(segment).toBeChecked();
    expect(segment.className).toContain('data-[state=checked]:border-border-control');
  });

  it('takes a fuller accessible name and the language of its label', () => {
    render(
      <RadioGroup.Root aria-label="Language">
        <Segment value="es" aria-label="Español" lang="es">
          ES
        </Segment>
      </RadioGroup.Root>,
    );
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveAttribute('lang', 'es');
  });

  it('keeps a hit area of at least 44 by 44 px whatever the track height', () => {
    render(
      <RadioGroup.Root aria-label="Period">
        <Segment value="week">Week</Segment>
      </RadioGroup.Root>,
    );
    const segment = screen.getByRole('radio', { name: 'Week' });
    expect(segment.className).toContain('min-w-tap');
    expect(segment.className).toContain('before:h-tap');
  });

  it('draws a tile of at least 44 by 44 px, filled with a semibold number once selected', () => {
    render(
      <RadioGroup.Root aria-label="Experience" value="7">
        <Segment value="1" variant="tile" aria-label="1, I have never kept one">
          1
        </Segment>
        <Segment value="7" variant="tile">
          7
        </Segment>
      </RadioGroup.Root>,
    );
    const seven = screen.getByRole('radio', { name: '7' });
    expect(seven).toBeChecked();
    expect(seven).toHaveAttribute('data-variant', 'tile');
    for (const name of [
      'aspect-square',
      'min-h-tap',
      'min-w-tap',
      'tabular-nums',
      'data-[state=checked]:bg-action',
      'data-[state=checked]:text-on-action',
      'data-[state=checked]:font-(weight:--mk-font-weight-semibold)',
    ])
      expect(seven.className).toContain(name);
    expect(screen.getByRole('radio', { name: '1, I have never kept one' })).toHaveTextContent('1');
  });

  it('skips a disabled option with the arrow keys', async () => {
    render(
      <RadioGroup.Root aria-label="Experience" defaultValue="1">
        <Segment value="1" variant="tile">
          1
        </Segment>
        <Segment value="2" variant="tile" disabled>
          2
        </Segment>
        <Segment value="3" variant="tile">
          3
        </Segment>
      </RadioGroup.Root>,
    );
    const two = screen.getByRole('radio', { name: '2' });
    expect(two).toBeDisabled();
    expect(two.className).toContain('disabled:opacity-(--mk-opacity-disabled)');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: '3' })).toHaveFocus());
    await userEvent.keyboard('{/ArrowRight}');
    expect(screen.getByRole('radio', { name: '3' })).toBeChecked();
  });
});
