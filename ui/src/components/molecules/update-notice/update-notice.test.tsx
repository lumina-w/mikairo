import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { UpdateNotice, type UpdateNoticeProps } from '@/components/molecules/update-notice';

const required: UpdateNoticeProps = {
  title: 'A new version is ready',
  children: 'Update now to get the latest changes.',
  laterLabel: 'Later',
  updateLabel: 'Update now',
  onLater: () => undefined,
  onUpdate: () => undefined,
};

describe('UpdateNotice', () => {
  it('renders on the server as a region named by its title', () => {
    const html = renderToStaticMarkup(<UpdateNotice {...required} />);
    expect(html).toContain('<section');
    expect(html).toContain('A new version is ready');
  });

  it('is a region named by its title and described by its body (WCAG 4.1.2)', () => {
    render(<UpdateNotice {...required} />);
    const region = screen.getByRole('region', { name: 'A new version is ready' });
    expect(region).toHaveAccessibleDescription('Update now to get the latest changes.');
  });

  it('floats where a toast sits, above the bottom nav when asked', () => {
    const { rerender } = render(<UpdateNotice {...required} />);
    const region = screen.getByRole('region');
    expect(region).toHaveClass('fixed', 'bottom-3', 'z-(--mk-z-index-toast)');
    rerender(<UpdateNotice {...required} placement="bottomNav" />);
    expect(region.className).toContain('bottom-[calc(var(--mk-size-bottom-nav)');
    rerender(<UpdateNotice {...required} inline />);
    expect(region).not.toHaveClass('fixed');
  });

  it('never takes the focus when it appears', () => {
    render(
      <>
        <button type="button">Log water</button>
        <UpdateNotice {...required} />
      </>,
    );
    expect(document.body).toHaveFocus();
  });

  it('runs Later and Update now from the keyboard (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onLater = vi.fn();
    const onUpdate = vi.fn();
    render(<UpdateNotice {...required} onLater={onLater} onUpdate={onUpdate} />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Later' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Update now' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onLater).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('keeps Update now focusable but unavailable, with its reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    render(
      <UpdateNotice
        {...required}
        onUpdate={onUpdate}
        updateDisabledReason="It updates when your focus session ends."
      />,
    );
    const update = screen.getByRole('button', { name: 'Update now' });
    expect(update).toHaveAttribute('aria-disabled', 'true');
    expect(update).toHaveAccessibleDescription('It updates when your focus session ends.');
    await user.click(update);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('keeps a 44 px hit area around each small button (WCAG 2.5.8)', () => {
    render(<UpdateNotice {...required} />);
    for (const name of ['Later', 'Update now']) {
      expect(screen.getByRole('button', { name })).toHaveClass('h-control-sm', 'before:h-tap');
    }
  });

  it('requires every text and both actions', () => {
    const { onLater, onUpdate, title } = required;
    // Only the types are checked: the elements are created, never rendered.
    expect(
      // @ts-expect-error The update label is required.
      <UpdateNotice title={title} laterLabel="Later" onLater={onLater} onUpdate={onUpdate}>
        Body
      </UpdateNotice>,
    ).toBeTruthy();
  });
});
