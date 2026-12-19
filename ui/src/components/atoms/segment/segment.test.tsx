import * as RadioGroup from '@radix-ui/react-radio-group';
import { render, screen } from '@testing-library/react';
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
});
