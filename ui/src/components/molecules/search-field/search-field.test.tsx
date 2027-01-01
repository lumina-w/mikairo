import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SearchField } from '@/components/molecules/search-field';

const base = { label: 'Search habits', placeholder: 'Reading', clearLabel: 'Clear search' };

describe('SearchField', () => {
  it('renders on the server a labelled search box with no clear button while empty (WCAG 1.3.1, 4.1.2)', () => {
    const html = renderToStaticMarkup(<SearchField {...base} />);
    expect(html).toContain('type="search"');
    render(<SearchField {...base} />);
    const box = screen.getByRole('searchbox', { name: 'Search habits' });
    expect(box).toHaveAttribute('enterkeyhint', 'search');
    expect(box).toHaveAttribute('autocomplete', 'off');
    expect(box).toHaveAttribute('placeholder', 'Reading');
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });

  it('hides the label on screen, still names the field and adds no height (WCAG 1.3.1, 4.1.2)', () => {
    const { rerender } = render(<SearchField {...base} />);
    expect(screen.getByText('Search habits')).not.toHaveClass('sr-only');
    rerender(<SearchField {...base} labelHidden />);
    expect(screen.getByRole('searchbox', { name: 'Search habits' })).toBeInTheDocument();
    expect(screen.getByText('Search habits')).toHaveClass('sr-only');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('status')).toHaveClass('empty:sr-only');
  });

  it('reports every keystroke at once and shows the clear button once there is text', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SearchField {...base} onValueChange={onValueChange} />);
    await user.type(screen.getByRole('searchbox'), 'Rea');
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual(['R', 'Re', 'Rea']);
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
  });

  it('clears with the button, reports the empty text and gives the focus back', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SearchField {...base} defaultValue="Read" onValueChange={onValueChange} />);
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByRole('searchbox')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });

  it('clears with Escape, and leaves Escape alone while empty (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SearchField {...base} defaultValue="Read" onValueChange={onValueChange} />);
    await user.click(screen.getByRole('searchbox'));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await user.keyboard('{Escape}');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('follows a controlled value', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState('Gym');
      return (
        <>
          <SearchField {...base} value={value} onValueChange={setValue} />
          <output>{value}</output>
        </>
      );
    }
    render(<Controlled />);
    expect(screen.getByRole('searchbox')).toHaveValue('Gym');
    await user.type(screen.getByRole('searchbox'), 's');
    expect(screen.getByText('Gyms', { selector: 'output' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('keeps a polite status in place and describes the field with the result count (WCAG 1.3.1, 4.1.3)', () => {
    const { rerender } = render(<SearchField {...base} />);
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    expect(status).toHaveClass('empty:sr-only');
    expect(screen.getByRole('searchbox')).not.toHaveAttribute('aria-describedby');
    rerender(<SearchField {...base} defaultValue="Read" resultsLabel="3 habits found" />);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('3 habits found');
    expect(screen.getByRole('searchbox')).toHaveAccessibleDescription('3 habits found');
  });

  it('stays focusable when disabled, says why and takes no text (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <SearchField
        {...base}
        defaultValue="Read"
        disabled
        disabledReason="Searching needs a connection"
        onValueChange={onValueChange}
      />,
    );
    const box = screen.getByRole('searchbox');
    expect(box).toHaveAttribute('aria-disabled', 'true');
    expect(box).toHaveAccessibleDescription('Searching needs a connection');
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
    await user.click(box);
    await user.keyboard('x{Escape}');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(box).toHaveValue('Read');
  });

  it('sizes the control and keeps the given id', () => {
    render(<SearchField {...base} id="habit-search" size="lg" />);
    const box = screen.getByRole('searchbox');
    expect(box).toHaveAttribute('id', 'habit-search');
    expect(box.parentElement).toHaveClass('h-control-lg');
  });

  it('requires its texts and the reason of a disabled field', () => {
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error The clear button needs a name.
    expect(<SearchField label="Search habits" placeholder="Reading" />).toBeTruthy();
    // @ts-expect-error The field needs a label.
    expect(<SearchField placeholder="Reading" clearLabel="Clear search" />).toBeTruthy();
    // @ts-expect-error A disabled field says why.
    expect(<SearchField {...base} disabled />).toBeTruthy();
  });

  it('reaches the clear button with Tab and clears with Enter (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(<SearchField {...base} defaultValue="Read" />);
    await user.tab();
    expect(screen.getByRole('searchbox')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Clear search' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('gives the clear button a 44 px target (WCAG 2.5.8)', () => {
    render(<SearchField {...base} defaultValue="Read" />);
    expect(screen.getByRole('button', { name: 'Clear search' })).toHaveClass('size-tap');
  });
});
