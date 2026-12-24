import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { offlineIllustration } from '@/assets';
import { Illustration, illustrationNames } from '@/components/atoms/illustration';

describe('Illustration', () => {
  it('renders a decorative image at the medium size by default (WCAG 1.1.1)', () => {
    const html = renderToStaticMarkup(<Illustration name="verify-email" />);
    expect(html).toContain('alt=""');
    expect(html).toContain('size-24');
  });

  it('takes its label as the text alternative (WCAG 1.1.1)', () => {
    render(<Illustration name="verify-email" label="An envelope" size="lg" />);
    expect(screen.getByRole('img', { name: 'An envelope' }).className).toContain('size-30');
  });

  it('draws the offline screen from its own file, decorative by default (WCAG 1.1.1)', () => {
    const { container } = render(<Illustration name="offline" />);
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('src', offlineIllustration);
  });

  it('knows every file of the illustrations folder', () => {
    const files = Object.keys(import.meta.glob('/src/assets/illustrations/*.svg')).map((path) =>
      path.replace(/^.*\/(.+)\.svg$/, '$1'),
    );
    expect([...illustrationNames].sort()).toEqual(files.sort());
  });
});
