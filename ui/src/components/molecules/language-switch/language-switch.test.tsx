import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  LanguageSwitch,
  type LanguageSwitchLanguage,
  type LanguageSwitchProps,
} from '@/components/molecules/language-switch';

const languages: [LanguageSwitchLanguage, LanguageSwitchLanguage] = [
  { value: 'es', name: 'Español', code: 'ES' },
  { value: 'en', name: 'English', code: 'EN' },
];

const required: LanguageSwitchProps = { label: 'Language', languages };

describe('LanguageSwitch', () => {
  it('renders on the server as a radio group with one radio per language', () => {
    const html = renderToStaticMarkup(<LanguageSwitch {...required} defaultValue="es" />);
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)).toHaveLength(2);
    expect(html).toContain('Español');
    expect(html).toContain('English');
  });

  it('names the group of radios with its visible label (WCAG 1.3.1)', () => {
    render(<LanguageSwitch {...required} />);
    const group = screen.getByRole('radiogroup', { name: 'Language' });
    const label = screen.getByText('Language');
    expect(group).toHaveAttribute('aria-labelledby', label.id);
    expect(label).toBeVisible();
  });

  it('names the group with aria-label and shows no label with hideLabel', () => {
    render(<LanguageSwitch {...required} hideLabel />);
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toHaveAttribute(
      'aria-label',
      'Language',
    );
    expect(screen.queryByText('Language')).toBeNull();
  });

  it('shows each language by its name, in its own language (WCAG 3.1.2)', () => {
    render(<LanguageSwitch {...required} />);
    const spanish = screen.getByRole('radio', { name: 'Español' });
    const english = screen.getByRole('radio', { name: 'English' });
    expect(spanish).toHaveAttribute('lang', 'es');
    expect(english).toHaveAttribute('lang', 'en');
    expect(spanish).toHaveTextContent('Español');
    expect(spanish).not.toHaveAttribute('aria-label');
  });

  it('shows the codes and keeps the full names, which start with them, with display="code" (WCAG 2.5.3)', () => {
    render(<LanguageSwitch {...required} display="code" hideLabel />);
    const spanish = screen.getByRole('radio', { name: 'Español' });
    expect(spanish).toHaveTextContent('ES');
    expect(spanish).toHaveAttribute('aria-label', 'Español');
    expect(spanish).toHaveAttribute('lang', 'es');
    expect(screen.getByRole('radio', { name: 'English' })).toHaveTextContent('EN');
  });

  it('exposes the chosen language as checked and the other as not (WCAG 4.1.2)', () => {
    render(<LanguageSwitch {...required} defaultValue="en" />);
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveAttribute('aria-checked', 'false');
  });

  it('raises the chosen language with a border and a semibold label, not colour alone (WCAG 1.4.1)', () => {
    render(<LanguageSwitch {...required} defaultValue="es" />);
    const spanish = screen.getByRole('radio', { name: 'Español' });
    expect(spanish).toHaveAttribute('data-state', 'checked');
    expect(spanish).toHaveClass(
      'border',
      'data-[state=checked]:font-(weight:--mk-font-weight-semibold)',
    );
  });

  it('gives each language a hit area of at least 44 px, also at sm (WCAG 2.5.8)', () => {
    render(<LanguageSwitch {...required} display="code" hideLabel size="sm" />);
    for (const radio of screen.getAllByRole('radio'))
      expect(radio).toHaveClass('min-w-tap', 'before:h-tap');
  });

  it('selects the default language when uncontrolled and reports a click', async () => {
    const onChange = vi.fn();
    render(<LanguageSwitch {...required} defaultValue="es" onChange={onChange} />);
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('radio', { name: 'English' }));
    expect(onChange).toHaveBeenCalledWith('en');
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  });

  it('follows value when controlled', async () => {
    function Controlled() {
      const [value, setValue] = useState('en');
      return <LanguageSwitch {...required} value={value} onChange={setValue} />;
    }
    render(<Controlled />);
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('radio', { name: 'Español' }));
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps a controlled value that the product does not change', async () => {
    const onChange = vi.fn();
    render(<LanguageSwitch {...required} value="es" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'English' }));
    expect(onChange).toHaveBeenCalledWith('en');
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveAttribute('aria-checked', 'true');
  });

  it('is one tab stop and the arrow keys move the selection (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <LanguageSwitch {...required} defaultValue="es" onChange={onChange} />
        <button type="button">After</button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveFocus();
    // Radix moves focus after the keydown and selects while the key is still down, as in a browser.
    await user.keyboard('{ArrowRight>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'English' })).toHaveFocus());
    await user.keyboard('{/ArrowRight}');
    expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith('en');
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it.each([
    ['sm', 'h-control-sm'],
    ['md', 'h-control-md'],
  ] as const)('sets the %s height', (size, height) => {
    render(<LanguageSwitch {...required} hideLabel size={size} />);
    expect(screen.getByRole('radiogroup')).toHaveClass(height);
  });

  it('fills its container with names and keeps its own width with codes', () => {
    const { container, rerender } = render(<LanguageSwitch {...required} />);
    expect(container.firstElementChild).toHaveClass('w-full');
    expect(screen.getByRole('radiogroup')).toHaveClass('w-full');
    rerender(<LanguageSwitch {...required} display="code" hideLabel />);
    expect(screen.getByRole('radiogroup')).toHaveClass('w-fit');
  });

  it('sends the selected language with a form', () => {
    const { container } = render(
      <form>
        <LanguageSwitch {...required} name="locale" defaultValue="en" />
      </form>,
    );
    const data = new FormData(container.querySelector('form') ?? undefined);
    expect(data.get('locale')).toBe('en');
  });

  it('requires a label and exactly two languages', () => {
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error The name of the group is required.
    expect(<LanguageSwitch languages={languages} />).toBeTruthy();
    // @ts-expect-error The switch takes exactly two languages.
    expect(<LanguageSwitch label="Language" languages={[languages[0]]} />).toBeTruthy();
  });
});
