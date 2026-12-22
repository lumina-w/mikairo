import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorTemplate } from '@/components/templates/error-template';

const base = {
  productName: 'Product',
  code: '404',
  title: 'Page not found',
  body: 'The link may be old.',
  actions: <button type="button">Go to Today</button>,
};

describe('ErrorTemplate', () => {
  it('renders on the server with one h1 inside the main landmark', () => {
    const html = renderToStaticMarkup(<ErrorTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('names the logo, titles the page and hides the decorative code', () => {
    render(<ErrorTemplate {...base} mainId="main" />);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('img', { name: 'Product' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByText('404')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('The link may be old.')).toBeInTheDocument();
  });

  it('colours the code by tone, action by default', () => {
    const { rerender } = render(<ErrorTemplate {...base} />);
    expect(screen.getByText('404')).toHaveClass('text-action-text');
    rerender(<ErrorTemplate {...base} tone="streak" code="Oops!" />);
    expect(screen.getByText('Oops!')).toHaveClass('text-streak-text');
  });

  it('puts the actions in their column and the reference after them', () => {
    const { container } = render(
      <ErrorTemplate {...base} reference="Error 500 · ref 7F3A" documentTitle="Error · Product" />,
    );
    const actions = container.querySelector('[data-slot="actions"]');
    expect(actions).toContainElement(screen.getByRole('button', { name: 'Go to Today' }));
    const reference = screen.getByText('Error 500 · ref 7F3A');
    expect(actions?.compareDocumentPosition(reference)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(document.title).toBe('Error · Product');
  });

  it('fits the window and scrolls only its column', () => {
    const { container } = render(<ErrorTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('h-dvh', 'overflow-hidden');
    const column = container.querySelector('[data-slot="scroll"]');
    expect(column).toHaveClass('min-h-0', 'overflow-y-auto', 'scrollbar-brand');
    expect(column).toContainElement(screen.getByRole('heading', { level: 1 }));
  });

  it('leaves the reference out when it is not given', () => {
    render(<ErrorTemplate {...base} />);
    expect(screen.queryByText(/ref/)).toBeNull();
  });
});
