import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AuthTemplate } from '@/components/templates/auth-template';

const base = {
  productName: 'Product',
  tagline: 'Small habits, every day.',
  title: 'Sign in',
  children: <form aria-label="Sign in form" />,
};

describe('AuthTemplate', () => {
  it('renders on the server with one h1 inside the main landmark', () => {
    const html = renderToStaticMarkup(<AuthTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('puts the title, subtitle, banner, form and footer in the main landmark, in order', () => {
    render(
      <AuthTemplate
        {...base}
        subtitle="Use your email"
        banner={<p>Banner</p>}
        footer={<p>Footer</p>}
        mainId="main"
      />,
    );
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main');
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    const texts = Array.from(main.querySelectorAll('h1, p, form')).map(
      (node) => node.textContent || node.getAttribute('aria-label'),
    );
    expect(texts).toEqual(['Sign in', 'Use your email', 'Banner', 'Sign in form', 'Footer']);
  });

  it('names the logo above the title and hides the decorative brand panel', () => {
    const { container } = render(<AuthTemplate {...base} />);
    expect(screen.getByRole('img', { name: 'Product' })).toBeInTheDocument();
    const panel = container.querySelector('aside');
    expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(panel).toHaveTextContent('Small habits, every day.');
    expect(panel).toHaveTextContent('Product');
  });

  it('lays out by its own width: brand panel and two columns from 1024 px', () => {
    const { container } = render(<AuthTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('@container');
    expect(container.querySelector('aside')).toHaveClass('hidden', '@min-[1024px]:flex');
    expect(screen.getByRole('img', { name: 'Product' })).toHaveClass('@min-[1024px]:hidden');
  });

  it('leaves out what it is not given and sets the document title', () => {
    render(<AuthTemplate {...base} documentTitle="Sign in · Product" />);
    expect(screen.getByRole('main')).not.toHaveAttribute('id');
    expect(screen.getByRole('main').querySelectorAll('p')).toHaveLength(0);
    expect(document.title).toBe('Sign in · Product');
  });
});
