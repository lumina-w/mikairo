import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Tabs, TabsActions } from '@/components/molecules/tabs';

const items = [
  { value: 'account', label: 'Account', panel: <input aria-label="Name" /> },
  { value: 'password', label: 'Password', panel: <input aria-label="Password" /> },
  { value: 'permissions', label: 'Permissions', panel: <p>Consents</p> },
];
const base = { 'aria-label': 'Sign-up steps', invalidLabel: 'has errors', items };

describe('Tabs', () => {
  it('renders on the server with a named tab list and the first tab selected (WCAG 4.1.2)', () => {
    const html = renderToStaticMarkup(<Tabs {...base} />);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Sign-up steps"');
    render(<Tabs {...base} />);
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps every panel mounted, labelled by its tab, and shows only the selected one (WCAG 1.3.1)', async () => {
    const user = userEvent.setup();
    render(<Tabs {...base} />);
    const name = screen.getByLabelText('Name');
    await user.type(name, 'Ana');
    await user.click(screen.getByRole('tab', { name: 'Password' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Ana');
    expect(screen.getByLabelText('Name').closest('[role="tabpanel"]')).toHaveClass(
      'data-[state=inactive]:hidden',
    );
    const active = screen
      .getAllByRole('tabpanel')
      .filter((panel) => panel.dataset.state === 'active');
    expect(active).toHaveLength(1);
    expect(active[0]).toHaveAccessibleName('Password');
  });

  it('marks its list for every part of a dialog only when asked', () => {
    const { rerender } = render(<Tabs {...base} />);
    const wrapper = screen.getByRole('tablist').parentElement?.parentElement;
    expect(wrapper).not.toHaveAttribute('data-every-part');
    rerender(<Tabs {...base} keepInParts />);
    expect(wrapper).toHaveAttribute('data-every-part', 'account');
  });

  it('draws the controls of the panel that shows beside the list, before the panels (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    const withActions = [
      {
        value: 'week',
        label: 'Week',
        panel: (
          <TabsActions end={<button>Filter</button>}>
            <button>Next week</button>
          </TabsActions>
        ),
      },
      {
        value: 'month',
        label: 'Month',
        panel: (
          <TabsActions>
            <button>Next month</button>
          </TabsActions>
        ),
      },
      { value: 'year', label: 'Year', panel: <p>Year</p> },
    ];
    const { container } = render(<Tabs {...base} items={withActions} />);
    const row = container.querySelector<HTMLElement>('[data-part="actions"]')!;
    const names = () =>
      within(row)
        .queryAllByRole('button')
        .map((button) => button.textContent);
    expect(names()).toEqual(['Next week', 'Filter']);
    expect(row.compareDocumentPosition(screen.getAllByRole('tabpanel')[0]!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    await user.click(screen.getByRole('tab', { name: 'Month' }));
    expect(names()).toEqual(['Next month']);
    await user.click(screen.getByRole('tab', { name: 'Year' }));
    expect(row).toBeEmptyDOMElement();
  });

  it('moves with the arrow keys, Home and End, and reports the value (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Tabs {...base} onValueChange={onValueChange} />);
    await user.tab();
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(onValueChange).toHaveBeenLastCalledWith('password');
    await user.keyboard('{End}');
    expect(onValueChange).toHaveBeenLastCalledWith('permissions');
    await user.keyboard('{Home}');
    expect(onValueChange).toHaveBeenLastCalledWith('account');
  });

  it('says in text that a tab holds an error, not by the icon or its colour alone (WCAG 1.4.1, 3.3.1)', () => {
    render(
      <Tabs
        {...base}
        items={items.map((item) => (item.value === 'password' ? { ...item, invalid: true } : item))}
      />,
    );
    const invalid = screen.getByRole('tab', { name: 'Password, has errors' });
    expect(invalid.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('tab', { name: 'Account' })).toBeInTheDocument();
  });

  it('says in text that a tab holds an answer, and lets its error win (WCAG 1.4.1)', () => {
    const marked = items.map((item) =>
      item.value === 'password' ? { ...item, mark: '1 chosen' } : item,
    );
    const { rerender } = render(<Tabs {...base} items={marked} />);
    const tab = screen.getByRole('tab', { name: 'Password, 1 chosen' });
    expect(tab.querySelectorAll('svg')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Account' }).querySelector('svg')).toBeNull();
    rerender(<Tabs {...base} items={marked.map((item) => ({ ...item, invalid: true }))} />);
    const invalid = screen.getByRole('tab', { name: 'Password, has errors' });
    expect(invalid.querySelectorAll('svg')).toHaveLength(1);
  });

  it('follows a controlled value; a disabled tab keeps the focus, never the selection', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Tabs {...base} value="password" />);
    expect(screen.getByRole('tab', { name: 'Password' })).toHaveAttribute('aria-selected', 'true');
    rerender(<Tabs {...base} value="permissions" />);
    expect(screen.getByRole('tab', { name: 'Permissions' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    rerender(
      <Tabs
        {...base}
        items={items.map((item) =>
          item.value === 'password'
            ? { ...item, disabled: true, disabledReason: 'Set an email first' }
            : item,
        )}
      />,
    );
    const password = screen.getByRole('tab', { name: 'Password' });
    expect(password).toHaveAttribute('aria-disabled', 'true');
    expect(password).toHaveAccessibleDescription('Set an email first');
    await user.click(password);
    expect(password).toHaveAttribute('aria-selected', 'false');
  });

  it('fills a narrow container, fits its tabs in a wide one and sizes the list', () => {
    render(<Tabs {...base} size="sm" />);
    expect(screen.getByRole('tablist')).toHaveClass(
      'w-full',
      'not-in-[[role=dialog]]:@regular:w-fit',
      'h-control-sm',
    );
    expect(screen.getByRole('tablist').closest('.\\@container')).not.toBeNull();
  });

  it('slides the tabs that do not fit instead of widening the page', () => {
    render(<Tabs {...base} />);
    expect(screen.getByRole('tablist')).toHaveClass('min-w-max');
    expect(screen.getByRole('tablist').parentElement).toHaveClass('overflow-x-auto');
  });

  it('keeps every tab as wide as its label and at least 96 px in a wide container', () => {
    render(<Tabs {...base} />);
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab).toHaveClass('min-w-max', 'flex-1');
      expect(tab.firstElementChild).toHaveClass('@regular:min-w-18');
    }
  });
});
