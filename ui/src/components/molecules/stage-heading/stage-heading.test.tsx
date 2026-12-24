import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { MenuItem } from '@/components/molecules/menu';
import { StageHeading } from '@/components/molecules/stage-heading';

const countLabel = (n: string) => `${n} pending items`;

const renameField = {
  label: 'Rename Research',
  placeholder: 'Stage name',
  counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
  tooShortMessage: 'Write a name',
  saveLabel: 'Save',
  cancelLabel: 'Cancel',
};

const actions = (onSelect = vi.fn()): MenuItem[] => [
  { value: 'rename', label: 'Rename', onSelect },
  { value: 'delete', label: 'Delete', tone: 'danger', onSelect: vi.fn() },
];

describe('StageHeading', () => {
  it('renders on the server as a level 3 heading with its title and count', () => {
    const html = renderToStaticMarkup(
      <StageHeading title="Research" count={3} countLabel={countLabel} locale="en-US" />,
    );
    expect(html).toContain('<h3');
    expect(html).toContain('Research');
    expect(html).toContain('3 pending items');
    expect(html).not.toContain('<button');
  });

  it('takes another heading level and formats the count with the locale', () => {
    render(
      <StageHeading
        title="Research"
        level={4}
        count={1200}
        countLabel={countLabel}
        locale="de-DE"
      />,
    );
    expect(screen.getByRole('heading', { level: 4, name: 'Research 1.200 pending items' }));
  });

  it('folds and unfolds the items it controls, with aria-expanded (WCAG 1.3.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    function Stage() {
      const [expanded, setExpanded] = useState(true);
      return (
        <>
          <StageHeading
            title="Research"
            controls="stage-items"
            expanded={expanded}
            onExpandedChange={setExpanded}
          />
          <ul id="stage-items" hidden={!expanded} />
        </>
      );
    }
    render(<Stage />);
    const toggle = screen.getByRole('button', { name: 'Research' });
    expect(toggle).toHaveAttribute('aria-controls', 'stage-items');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle.closest('[data-collapsed]')).not.toBeNull();
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens its menu of actions from a button named by actionsLabel', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    render(
      <StageHeading
        title="Research"
        actions={actions(onRename)}
        actionsLabel="Actions for Research"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Actions for Research' }));
    expect(screen.getByRole('menu', { name: 'Actions for Research' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  it('moves the stage up and down from its drag handle with the arrow keys (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(
      <StageHeading
        title="Research"
        move={{ label: 'Move Research', instructions: 'Use the arrow keys', onMove }}
      />,
    );
    const handle = screen.getByRole('button', { name: 'Move Research' });
    expect(handle).toHaveAccessibleDescription('Use the arrow keys');
    handle.focus();
    await user.keyboard('{ArrowUp}{ArrowDown}');
    expect(onMove.mock.calls).toEqual([['up'], ['down']]);
  });

  it('offers Move up and Move down in the menu, each a single click (WCAG 2.5.7)', async () => {
    const user = userEvent.setup();
    const onUp = vi.fn();
    const onDown = vi.fn();
    render(
      <StageHeading
        title="Research"
        move={{ label: 'Move Research', instructions: 'Use the arrow keys', onMove: vi.fn() }}
        actions={[
          { value: 'up', label: 'Move up', onSelect: onUp },
          { value: 'down', label: 'Move down', onSelect: onDown },
        ]}
        actionsLabel="Actions for Research"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Actions for Research' }));
    await user.click(screen.getByRole('menuitem', { name: 'Move up' }));
    expect(onUp).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Actions for Research' }));
    await user.click(screen.getByRole('menuitem', { name: 'Move down' }));
    expect(onDown).toHaveBeenCalledTimes(1);
  });

  it('keeps the handle, the toggle and the menu button 44 px high (WCAG 2.5.8)', () => {
    render(
      <StageHeading
        title="Research"
        controls="stage-items"
        expanded
        onExpandedChange={vi.fn()}
        move={{ label: 'Move Research', instructions: 'Use the arrow keys', onMove: vi.fn() }}
        actions={actions()}
        actionsLabel="Actions for Research"
      />,
    );
    expect(screen.getByRole('button', { name: 'Research' })).toHaveClass('min-h-tap');
    expect(screen.getByRole('button', { name: 'Move Research' })).toHaveClass('size-tap');
    expect(screen.getByRole('button', { name: 'Actions for Research' })).toHaveClass('size-tap');
  });

  it('keeps the handle and the menu focusable but inert while disabled, with the reason', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(
      <StageHeading
        title="Research"
        disabled
        disabledReason="Connect to edit the backlog"
        move={{ label: 'Move Research', instructions: 'Use the arrow keys', onMove }}
        actions={actions()}
        actionsLabel="Actions for Research"
      />,
    );
    const menuButton = screen.getByRole('button', { name: 'Actions for Research' });
    expect(menuButton).toHaveAttribute('aria-disabled', 'true');
    await user.click(menuButton);
    expect(screen.queryByRole('menu')).toBeNull();
    const handle = screen.getByRole('button', { name: 'Move Research' });
    handle.focus();
    await user.keyboard('{ArrowUp}');
    expect(onMove).not.toHaveBeenCalled();
    await user.tab();
    expect(menuButton).toHaveFocus();
  });

  it('renames in place: the field takes the focus, Enter saves and Escape cancels', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    const onRenameCancel = vi.fn();
    render(
      <StageHeading
        title="Research"
        renaming
        renameField={renameField}
        onRename={onRename}
        onRenameCancel={onRenameCancel}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'Rename Research' });
    expect(field).toHaveFocus();
    expect(field).toHaveValue('Research');
    expect(field).toHaveAttribute('maxLength', '80');
    expect(screen.queryByRole('heading')).toBeNull();
    await user.clear(field);
    await user.type(field, '  Reading {Enter}');
    expect(onRename).toHaveBeenCalledWith('Reading');
    await user.keyboard('{Escape}');
    expect(onRenameCancel).toHaveBeenCalledTimes(1);
  });

  it('refuses a blank title with the too-short message and takes another maximum', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    render(
      <StageHeading
        title="Research"
        renaming
        renameField={{ ...renameField, maxLength: 40, error: undefined }}
        onRename={onRename}
        onRenameCancel={vi.fn()}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'Rename Research' });
    expect(field).toHaveAttribute('maxLength', '40');
    await user.clear(field);
    await user.keyboard('{Enter}');
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByText('Write a name')).toBeInTheDocument();
  });

  it('shows no handle and no menu when the product leaves them out, as when archived', () => {
    render(<StageHeading title="Research" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Research' })).toBeInTheDocument();
  });
});
