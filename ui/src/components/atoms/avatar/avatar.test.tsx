import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar } from '@/components/atoms/avatar';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const photo = (container: HTMLElement) => container.querySelector('img');

describe('Avatar', () => {
  it.each([
    ['Ana Torres', 'AT'],
    ['Ana María de la Torre', 'AT'],
    ['ángela', 'Á'],
    ['  ana  ', 'A'],
    ['', ''],
  ])('shows the initials of "%s"', (name, shown) => {
    const { container } = render(<Avatar name={name} />);
    expect(container.firstElementChild?.textContent).toBe(shown);
  });

  it('leaves the name of its control alone, with and without a photo (WCAG 1.1.1)', () => {
    render(
      <>
        <button type="button">
          <Avatar name="Ana Torres" /> Account
        </button>
        <button type="button">
          <Avatar name="Ana Torres" src="/photo.webp" /> Profile
        </button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('falls back to the initials when the photo fails, and tries a new one', () => {
    const { container, rerender } = render(<Avatar name="Ana Torres" src="/one.webp" />);
    expect(container.textContent).toBe('');
    const image = photo(container);
    if (!image) throw new Error('no photo');
    fireEvent.error(image);
    expect(photo(container)).toBeNull();
    expect(container.textContent).toBe('AT');
    rerender(<Avatar name="Ana Torres" src="/two.webp" />);
    expect(photo(container)).toHaveAttribute('src', '/two.webp');
  });

  it('has three sizes, md by default', () => {
    const { container, rerender } = render(<Avatar name="Ana" />);
    const root = () => container.firstElementChild;
    expect(root()).toHaveClass('size-(--mk-size-control-md)');
    rerender(<Avatar name="Ana" size="sm" />);
    expect(root()).toHaveClass('size-(--mk-size-control-sm)');
    rerender(<Avatar name="Ana" size="lg" />);
    expect(root()).toHaveClass('size-(--mk-size-icon-hero)');
  });

  it('keeps the initials at 4.5:1 on their fill in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      expect(
        contrastRatio(tokens.color[mode]['action-text'], tokens.color[mode]['action-subtle']),
        mode,
      ).toBeGreaterThanOrEqual(4.5);
  });
});
