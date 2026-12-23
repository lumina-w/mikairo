import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  StopwatchStopSheet,
  type StopwatchStopSheetProps,
} from '@/components/organisms/stopwatch-stop-sheet';

const base: StopwatchStopSheetProps = {
  open: true,
  title: 'Log the run',
  closeLabel: 'Close',
  measured: 'You timed 23 minutes of Read.',
  minutes: 23,
  minutesLabel: 'Minutes to log',
  minutesLabels: {
    decrease: 'Subtract a minute',
    increase: 'Add a minute',
    minimumReached: 'A log takes at least 1 minute',
    maximumReached: '1440 minutes is the most one run can log',
  },
  minutesValueText: (formatted) => `${formatted} minutes`,
  locale: 'en',
  saveLabel: 'Save',
  cancelLabel: 'Back',
  onClose: () => undefined,
  onMinutesChange: () => undefined,
  onSave: () => undefined,
};

describe('StopwatchStopSheet', () => {
  it('is a modal dialog named by its title that says what the run measured (WCAG 1.3.1)', () => {
    render(<StopwatchStopSheet {...base} />);
    const dialog = screen.getByRole('dialog', { name: 'Log the run' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('You timed 23 minutes of Read.')).toBeInTheDocument();
  });

  it('names the minutes by their visible label and keeps them from 1 to 1440 (WCAG 1.3.1, 4.1.2)', () => {
    render(<StopwatchStopSheet {...base} />);
    const minutes = screen.getByRole('spinbutton', { name: 'Minutes to log' });
    expect(minutes).toHaveAttribute('aria-valuemin', '1');
    expect(minutes).toHaveAttribute('aria-valuemax', '1440');
    expect(minutes).toHaveAttribute('aria-valuetext', '23 minutes');
  });

  it('reports the new minutes (WCAG 3.3.4)', async () => {
    const onMinutesChange = vi.fn();
    render(<StopwatchStopSheet {...base} onMinutesChange={onMinutesChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add a minute' }));
    expect(onMinutesChange).toHaveBeenCalledWith(24);
  });

  it('saves with Save, the submit button of the form that holds the fields (WCAG 1.3.1)', async () => {
    const onSave = vi.fn();
    render(
      <StopwatchStopSheet {...base} onSave={onSave}>
        <input aria-label="Pages" />
      </StopwatchStopSheet>,
    );
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
    const pages = screen.getByRole<HTMLInputElement>('textbox', { name: 'Pages' });
    expect(save).toHaveAttribute('type', 'submit');
    expect(save.form).not.toBeNull();
    expect(save.form).toBe(pages.form);
    await userEvent.click(save);
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('goes back to the run with Back and with Escape (WCAG 2.1.1, 3.3.4)', async () => {
    const onClose = vi.fn();
    render(<StopwatchStopSheet {...base} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps a blocked Save focusable, says why and does not save (WCAG 4.1.2)', async () => {
    const onSave = vi.fn();
    render(
      <StopwatchStopSheet
        {...base}
        onSave={onSave}
        saveDisabled
        saveDisabledReason="The run was closed on another device"
      >
        <input aria-label="Pages" />
      </StopwatchStopSheet>,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveAccessibleDescription('The run was closed on another device');
    await userEvent.click(save);
    fireEvent.submit(screen.getByRole<HTMLInputElement>('textbox', { name: 'Pages' }).form!);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('marks Save busy while the log is written (WCAG 4.1.2)', async () => {
    const onSave = vi.fn();
    render(<StopwatchStopSheet {...base} onSave={onSave} saving savingReason="Saving the log" />);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(save);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows the banner before the fields (WCAG 1.3.2)', () => {
    render(
      <StopwatchStopSheet {...base} banner={<p>This run is already closed</p>}>
        <input aria-label="Pages" />
      </StopwatchStopSheet>,
    );
    const banner = screen.getByText('This run is already closed');
    const pages = screen.getByRole('textbox', { name: 'Pages' });
    expect(banner.compareDocumentPosition(pages) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('changes the minutes with the arrows and saves with Enter (WCAG 2.1.1)', async () => {
    const onMinutesChange = vi.fn();
    const onSave = vi.fn();
    render(<StopwatchStopSheet {...base} onMinutesChange={onMinutesChange} onSave={onSave} />);
    screen.getByRole('spinbutton', { name: 'Minutes to log' }).focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(onMinutesChange).toHaveBeenLastCalledWith(24);
    await userEvent.keyboard('{Enter}');
    expect(onSave).toHaveBeenCalledOnce();
  });
});
