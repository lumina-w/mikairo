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
  it('renders on the server with one h1 inside the main landmark', () => {
    const html = renderToStaticMarkup(<InterstitialTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('puts the banner, title, subtitle, summary, answers and footer in order', () => {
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

  it('names the logo and hides the decorative brand panel', () => {
    const { container } = render(<InterstitialTemplate {...base} />);
    expect(screen.getByRole('img', { name: 'Product' })).toBeInTheDocument();
    expect(container.querySelector('aside')).toHaveAttribute('aria-hidden', 'true');
  });

  it('leaves out what it is not given and sets the document title', () => {
    const { container } = render(
      <InterstitialTemplate {...base} documentTitle="New privacy policy · Product" />,
    );
    expect(screen.getByRole('main')).not.toHaveAttribute('id');
    expect(container.querySelector('[data-slot="banner"]')).toBeNull();
    expect(document.title).toBe('New privacy policy · Product');
  });
});
