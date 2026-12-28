import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AuthTemplate } from '@/components/templates/auth-template';

const base = {
  productName: 'Product',
  tagline: 'Small habits, every day.',
  title: 'Sign in',
  subtitle: 'Use your email',
  children: <form aria-label="Sign in form" />,
};

describe('AuthTemplate', () => {
  it('renders on the server with one h1 inside the main landmark (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<AuthTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('puts the banner, title, subtitle, form and footer in the main landmark, in order (WCAG 1.3.2, 2.4.1)', () => {
    render(<AuthTemplate {...base} banner={<p>Banner</p>} footer={<p>Footer</p>} mainId="main" />);
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main');
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    const texts = Array.from(main.querySelectorAll('h1, p, form'))
      .filter((node) => !node.closest('aside'))
      .map((node) => node.textContent || node.getAttribute('aria-label'));
    expect(texts).toEqual(['Banner', 'Sign in', 'Use your email', 'Sign in form', 'Footer']);
  });

  it('puts the banner at the top of the form column, before the logo, in the flow', () => {
    const { container } = render(<AuthTemplate {...base} banner={<p>Banner</p>} />);
    const slot = container.querySelector('[data-slot="banner"]');
    expect(slot).toHaveTextContent('Banner');
    expect(slot?.parentElement).toHaveClass('max-w-100');
    expect(slot?.nextElementSibling).toBe(screen.getByRole('img', { name: 'Product' }));
  });

  it('names the logo above the title and hides the decorative brand panel (WCAG 1.1.1, 1.3.1)', () => {
    const { container } = render(<AuthTemplate {...base} />);
    expect(screen.getByRole('img', { name: 'Product' })).toBeInTheDocument();
    const panel = container.querySelector('aside');
    expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(panel).toHaveTextContent('Small habits, every day.');
    expect(panel).toHaveTextContent('Product');
  });

  it('lays out by its own width: brand panel and two columns from 1024 px (WCAG 1.4.10)', () => {
    const { container } = render(<AuthTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('@container');
    expect(container.querySelector('aside')).toHaveClass('hidden', '@desktop:flex');
    expect(screen.getByRole('img', { name: 'Product' })).toHaveClass('@desktop:hidden');
  });

  it('gives the room of the logo and the subtitle to a banner that shows', () => {
    const { container } = render(<AuthTemplate {...base} banner={<p>Banner</p>} />);
    const hides = 'group-has-[[data-slot=banner]:not(:empty)]/column:hidden';
    expect(screen.getByText(base.subtitle as string)).toHaveClass(hides);
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveClass(hides);
    expect(container.querySelector('[data-slot="banner"]')).toHaveClass('empty:hidden');
  });

  it('leaves out what it is not given and sets the document title (WCAG 2.4.2)', () => {
    const { container } = render(<AuthTemplate {...base} documentTitle="Sign in · Product" />);
    expect(screen.getByRole('main')).not.toHaveAttribute('id');
    expect(container.querySelector('[data-slot="banner"]')).toBeNull();
    expect(document.title).toBe('Sign in · Product');
  });

  it('fits the window and scrolls only its column, never the document (WCAG 1.4.10)', () => {
    const { container } = render(<AuthTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('h-dvh', 'overflow-hidden');
    const column = container.querySelector('[data-slot="scroll"]');
    expect(column).toHaveClass('min-h-0', 'overflow-y-auto', 'scrollbar-brand');
    expect(column).toContainElement(screen.getByRole('heading', { level: 1 }));
  });

  it('keeps phone spacing tight so a sign-in fits a 360 by 640 window', () => {
    const { container } = render(<AuthTemplate {...base} />);
    const column = container.querySelector('[data-slot="scroll"]');
    expect(column).toHaveClass('py-3', '@tablet:p-10');
    expect(column?.firstElementChild).toHaveClass('gap-3', '@tablet:gap-6');
  });
});
