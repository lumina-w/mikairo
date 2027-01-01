import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VisionCover, type VisionCoverProps } from '@/components/organisms/vision-cover';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const vision: VisionCoverProps = {
  title: 'My vision for 2027',
  progress: 25,
  progressLabel: 'Progress of the year',
  progressText: '25% of the year achieved',
};

describe('VisionCover', () => {
  it('renders on the server with only its title and progress', () => {
    const html = renderToStaticMarkup(<VisionCover {...vision} />);
    expect(html).toContain('My vision for 2027');
    expect(html).not.toContain('<img');
  });

  it('is a section named by its heading (WCAG 1.3.1)', () => {
    render(<VisionCover {...vision} headingLevel={3} />);
    expect(screen.getByRole('region', { name: 'My vision for 2027' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('My vision for 2027');
  });

  it('shows the phrase, the time left and the actions', () => {
    render(
      <VisionCover
        {...vision}
        phrase="A year to build with calm"
        detail="280 days left"
        actions={<button type="button">Edit cover</button>}
      />,
    );
    expect(screen.getByText('A year to build with calm')).toBeInTheDocument();
    expect(screen.getByText('280 days left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit cover' })).toBeInTheDocument();
  });

  it('shows the description under the phrase in every layout, in small text', () => {
    for (const layout of ['cover', 'split', 'overlay'] as const) {
      const { unmount } = render(
        <VisionCover {...vision} layout={layout} phrase="With calm" description="One by one" />,
      );
      expect(screen.getByText('With calm').nextElementSibling).toBe(screen.getByText('One by one'));
      expect(screen.getByText('One by one')).toHaveClass('text-style-body-sm');
      unmount();
    }
  });

  it('gives the progress in words, on the bar and under it (WCAG 4.1.2)', () => {
    render(<VisionCover {...vision} />);
    const bar = screen.getByRole('progressbar', { name: 'Progress of the year' });
    expect(bar).toHaveAttribute('aria-valuenow', '25');
    expect(bar).toHaveAttribute('aria-valuetext', '25% of the year achieved');
    expect(screen.getByText('25% of the year achieved')).toBeInTheDocument();
  });

  it('keeps an out of range progress inside the bar', () => {
    render(<VisionCover {...vision} progress={140} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('shows the image as decoration and leaves it out when it fails (WCAG 1.1.1)', () => {
    const { container } = render(<VisionCover {...vision} image="/cover.jpg" />);
    const image = container.querySelector('img');
    expect(image).toHaveAttribute('alt', '');
    if (image) fireEvent.error(image);
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('lays the words on their own surface over the image, or beside it when split', () => {
    const { container, rerender } = render(<VisionCover {...vision} image="/cover.jpg" />);
    expect(container.querySelector('[data-part="words"]')).toHaveClass('bg-surface');
    expect(container.querySelector('img')).toHaveClass('@tablet:absolute');
    rerender(<VisionCover {...vision} image="/cover.jpg" layout="split" />);
    expect(container.querySelector('section')).toHaveClass('@tablet:flex-row');
    expect(container.querySelector('img')).toHaveClass('aspect-video');
    expect(container.querySelector('img')).not.toHaveClass('@tablet:absolute');
    expect(container.querySelector('img')?.className).not.toContain('aspect-auto');
  });

  it('hides all its words at rest and reveals them to the keyboard (WCAG 2.1.1)', () => {
    const { container } = render(
      <VisionCover {...vision} layout="overlay" image="/a.jpg" phrase="To play again" />,
    );
    expect(screen.getByRole('region', { name: 'My vision for 2027' })).toHaveAttribute(
      'tabindex',
      '0',
    );
    const words = container.querySelector('[data-part="words"]');
    expect(words).toHaveAttribute('data-theme', 'dark');
    expect(words?.className).toContain('group-[:not(:hover):not(:focus-within)]:translate-y-full');
    expect(words).toHaveClass('transition-transform', 'duration-sheet');
    // Only where there is a pointer to hover with.
    expect(words?.className).not.toMatch(/(^| )(group-\S+:)?translate-y-full/);
    expect(words).toHaveTextContent('To play again');
    expect(words).toContainElement(screen.getByRole('progressbar'));
    expect(container.querySelector('[data-part="frame"]')).toHaveClass(
      'aspect-video',
      '@tablet:min-h-72',
    );
  });

  it('reaches at least the middle of the image with its gradient, which fades above the words', () => {
    const { container } = render(<VisionCover {...vision} layout="overlay" image="/a.jpg" />);
    expect(container.querySelector('section')).toHaveClass('overflow-clip');
    expect(container.querySelector('[data-part="words"]')).toHaveClass('min-h-1/2', 'self-end');
    const fade = container.querySelector('[data-part="fade"]');
    expect(fade).toHaveClass('flex-1', 'from-scrim', 'to-transparent');
    // The words never stand on less than the scrim.
    expect(fade?.nextElementSibling).toHaveClass('from-bg', 'to-scrim');
    expect(fade?.nextElementSibling).toContainElement(screen.getByRole('heading'));
  });

  it('shows the colour of the area in place of a missing image', () => {
    const { container } = render(<VisionCover {...vision} layout="overlay" areaColor="teal" />);
    expect(container.querySelector('section')).toHaveClass('bg-category-teal');
    expect(container.querySelector('[data-part="words"]')?.className).not.toContain(
      'translate-y-full',
    );
  });

  it('keeps the words of the overlay in sight when its image fails', () => {
    const { container } = render(<VisionCover {...vision} layout="overlay" image="/gone.jpg" />);
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(container.querySelector('[data-part="words"]')?.className).not.toContain(
      'translate-y-full',
    );
  });

  it('keeps the words of the overlay at 4.5:1 on its scrim over a white photo (WCAG 1.4.3)', () => {
    // The scrim is 60% of its colour; white shows through the rest.
    const channel = (value: number) =>
      Math.round(value * 0.6 + 255 * 0.4)
        .toString(16)
        .padStart(2, '0');
    const over = `#${[0x03, 0x06, 0x0c].map(channel).join('')}`;
    expect(contrastRatio(tokens.color.dark.fg, over)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps its texts on the surface, at 4.5:1 in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const text of ['fg', 'fg-muted'] as const)
        expect(
          contrastRatio(tokens.color[mode][text], tokens.color[mode].surface),
        ).toBeGreaterThanOrEqual(4.5);
  });
});
