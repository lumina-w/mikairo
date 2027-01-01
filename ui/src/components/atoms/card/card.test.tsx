import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from '@/components/atoms/card';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Card', () => {
  it('renders a plain div with the card radius, a border and the default padding', () => {
    render(<Card>Your starting point</Card>);
    const card = screen.getByText('Your starting point');
    expect(card.tagName).toBe('DIV');
    expect(card).not.toHaveAttribute('role');
    for (const name of ['rounded-card', 'border', 'border-border', 'bg-surface', 'p-inset-card'])
      expect(card.className).toContain(name);
  });

  it('renders the element passed in `as`, for landmark and list semantics (WCAG 1.3.1)', () => {
    render(
      <ul>
        <Card as="li">One</Card>
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('One');
  });

  it('is a named region when a section points at its heading', () => {
    render(
      <Card as="section" aria-labelledby="level-title">
        <h3 id="level-title">Your level</h3>
      </Card>,
    );
    expect(screen.getByRole('region', { name: 'Your level' })).toBeInTheDocument();
  });

  it('gives each tone its fill and border, and `selected` the action pair', () => {
    const { rerender } = render(<Card tone="sunken">Card</Card>);
    expect(screen.getByText('Card').className).toContain('bg-surface-sunken');
    rerender(<Card tone="highlight">Card</Card>);
    expect(screen.getByText('Card')).toHaveClass('bg-action-subtle', 'border-border');
    rerender(<Card tone="selected">Card</Card>);
    const card = screen.getByText('Card');
    expect(card).toHaveAttribute('data-tone', 'selected');
    expect(card.className).toContain('border-action');
    expect(card.className).toContain('bg-action-subtle');
  });

  it('sets the padding and the raised shadow', () => {
    const { rerender } = render(<Card padding="sm">Card</Card>);
    expect(screen.getByText('Card').className).toContain('p-3');
    rerender(
      <Card padding="lg" elevation="raised">
        Card
      </Card>,
    );
    expect(screen.getByText('Card').className).toContain('p-6');
    expect(screen.getByText('Card').className).toContain('shadow-sm');
  });

  it('keeps its content at 4.5:1 on the fill of every tone, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const fill of ['surface', 'surface-sunken', 'action-subtle'] as const)
        expect(
          contrastRatio(tokens.color[mode].fg, tokens.color[mode][fill]),
        ).toBeGreaterThanOrEqual(4.5);
  });
});
