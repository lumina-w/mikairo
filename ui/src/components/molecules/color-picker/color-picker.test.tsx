import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ColorPicker, type ColorPickerLabels } from '@/components/molecules/color-picker';

const colorLabels: ColorPickerLabels = {
  amber: 'Amber',
  blue: 'Blue',
  cyan: 'Cyan',
  fuchsia: 'Fuchsia',
  green: 'Green',
  indigo: 'Indigo',
  lime: 'Lime',
  orange: 'Orange',
  rose: 'Rose',
  slate: 'Slate',
  teal: 'Teal',
  violet: 'Violet',
};
const order = [
  'Blue',
  'Indigo',
  'Violet',
  'Fuchsia',
  'Rose',
  'Orange',
  'Amber',
  'Lime',
  'Green',
  'Teal',
  'Cyan',
  'Slate',
];
const base = { label: 'Color', colorLabels };

describe('ColorPicker', () => {
  it('renders on the server as a radio group named by its label (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<ColorPicker {...base} />);
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-labelledby=');
    render(<ColorPicker {...base} />);
    const group = screen.getByRole('radiogroup', { name: 'Color' });
    expect(screen.getByText('Color')).toBeVisible();
    expect(group).toBeInTheDocument();
  });

  it('shows the 12 colors in the palette order, each a radio named by its label (WCAG 4.1.2)', () => {
    render(<ColorPicker {...base} />);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('aria-label'))).toEqual(order);
    expect(radios.every((radio) => radio.getAttribute('aria-checked') === 'false')).toBe(true);
  });

  it('shows the chosen color by its name and its check, not by colour alone (WCAG 1.4.1)', () => {
    render(<ColorPicker {...base} defaultValue="teal" />);
    const chosen = screen.getByRole('radio', { checked: true });
    expect(chosen).toHaveAccessibleName(base.colorLabels.teal);
    expect(chosen.querySelector('svg')?.getAttribute('class')).toContain('lucide-check');
  });

  it('lays the swatches out six per row', () => {
    render(<ColorPicker {...base} />);
    expect(screen.getByRole('radiogroup').className).toContain('grid-cols-6');
  });

  it('keeps every swatch on a 44 px hit area (WCAG 2.5.8)', () => {
    render(<ColorPicker {...base} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio.className).toContain('size-tap');
  });

  it('hides the label on screen and keeps it as the name of the group', () => {
    render(<ColorPicker {...base} labelHidden />);
    expect(screen.getByRole('radiogroup', { name: 'Color' })).toBeInTheDocument();
    expect(screen.getByText('Color').className).toContain('sr-only');
  });

  it('checks the default color while uncontrolled and reports the next one', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ColorPicker {...base} defaultValue="teal" onValueChange={onValueChange} />);
    expect(screen.getByRole('radio', { name: 'Teal' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Rose' }));
    expect(onValueChange).toHaveBeenCalledWith('rose');
    expect(screen.getByRole('radio', { name: 'Rose' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Teal' })).not.toBeChecked();
  });

  it('follows a controlled value and only reports the change', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <ColorPicker {...base} value="blue" onValueChange={onValueChange} />,
    );
    await user.click(screen.getByRole('radio', { name: 'Green' }));
    expect(onValueChange).toHaveBeenCalledWith('green');
    expect(screen.getByRole('radio', { name: 'Blue' })).toBeChecked();
    rerender(<ColorPicker {...base} value="green" onValueChange={onValueChange} />);
    expect(screen.getByRole('radio', { name: 'Green' })).toBeChecked();
  });

  it('is one tab stop whose arrow keys move the focus and the choice (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ColorPicker {...base} defaultValue="violet" />
        <button type="button">After</button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Violet' })).toHaveFocus();
    // Radix moves focus after the keydown and checks while the key is still down, as in a browser.
    await user.keyboard('{ArrowRight>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Fuchsia' })).toHaveFocus());
    await user.keyboard('{/ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Fuchsia' })).toBeChecked();
    await user.keyboard('{ArrowLeft>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Violet' })).toHaveFocus());
    await user.keyboard('{/ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Violet' })).toBeChecked();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('checks the focused color with Space when none is chosen', async () => {
    const user = userEvent.setup();
    render(<ColorPicker {...base} />);
    await user.tab();
    const blue = screen.getByRole('radio', { name: 'Blue' });
    expect(blue).toHaveFocus();
    await user.keyboard(' ');
    expect(blue).toBeChecked();
  });

  it('sends the chosen color with a form under its name', () => {
    render(
      <form aria-label="Category">
        <ColorPicker {...base} name="color" defaultValue="amber" />
      </form>,
    );
    const form = screen.getByRole('form', { name: 'Category' }) as HTMLFormElement;
    expect(new FormData(form).get('color')).toBe('amber');
  });

  it('requires a label and the names of the colors', () => {
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error The label is required.
    expect(<ColorPicker colorLabels={colorLabels} />).toBeTruthy();
    // @ts-expect-error The names of the colors are required.
    expect(<ColorPicker label="Color" />).toBeTruthy();
  });
});
