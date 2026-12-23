import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InterstitialTemplate } from '@/components/templates/interstitial-template';

const base = {
  productName: 'Product',
  tagline: 'Small habits, every day.',
  title: 'Our privacy policy changed',
  subtitle: 'Accept it to keep going',
  children: <p>What changed</p>,
  actions: (
    <>
      <button type="button">Accept</button>
      <button type="button">Delete account</button>
    </>
  ),
};

describe('InterstitialTemplate', () => {
  it('renders on the server with one h1 inside the main landmark (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<InterstitialTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('puts the banner, title, subtitle, summary, answers and footer in order (WCAG 1.3.2, 2.4.1)', () => {
    render(
      <InterstitialTemplate
        {...base}
        banner={<p>Banner</p>}
        footer={<p>Footer</p>}
        mainId="main"
      />,
    );
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Our privacy policy changed' }),
    ).toBeInTheDocument();
    const texts = Array.from(main.querySelectorAll('h1, p, button'))
      .filter((node) => !node.closest('aside'))
      .map((node) => node.textContent);
    expect(texts).toEqual([
      'Banner',
      'Our privacy policy changed',
      'Accept it to keep going',
      'What changed',
      'Accept',
      'Delete account',
      'Footer',
    ]);
  });

  it('stacks the answers in their own slot', () => {
    const { container } = render(<InterstitialTemplate {...base} />);
    const actions = container.querySelector('[data-slot="actions"]');
    expect(actions).toHaveClass('flex-col');
    expect(actions?.children).toHaveLength(2);
  });

  it('names the logo and hides the decorative brand panel (WCAG 1.1.1)', () => {
    const { container } = render(<InterstitialTemplate {...base} />);
    expect(screen.getByRole('img', { name: 'Product' })).toBeInTheDocument();
    expect(container.querySelector('aside')).toHaveAttribute('aria-hidden', 'true');
  });

  it('leaves out what it is not given and sets the document title (WCAG 2.4.2)', () => {
    const { container } = render(
      <InterstitialTemplate {...base} documentTitle="New privacy policy · Product" />,
    );
    expect(screen.getByRole('main')).not.toHaveAttribute('id');
    expect(container.querySelector('[data-slot="banner"]')).toBeNull();
    expect(document.title).toBe('New privacy policy · Product');
  });

  it('lays out by its own width, one column below 1024 px (WCAG 1.4.10)', () => {
    const { container } = render(<InterstitialTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('@container', 'h-dvh', 'overflow-hidden');
    expect(container.querySelector('aside')).toHaveClass('hidden', '@desktop:flex');
    expect(container.querySelector('[data-slot="scroll"]')).toHaveClass('overflow-y-auto');
  });
});
