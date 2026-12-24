import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ExportStatusCard } from '@/components/molecules/export-status-card';

describe('ExportStatusCard', () => {
  it('is a section named by its title that offers the export (WCAG 1.3.1)', async () => {
    const onExport = vi.fn();
    render(
      <ExportStatusCard
        title="Your data"
        status="idle"
        detail="A ZIP with everything you saved."
        exportLabel="Export my data"
        onExport={onExport}
      />,
    );
    expect(screen.getByRole('region', { name: 'Your data' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your data', level: 3 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Export my data' }));
    expect(onExport).toHaveBeenCalledOnce();
  });

  it('says the archive is being prepared in a live region and offers nothing (WCAG 4.1.3)', () => {
    render(
      <ExportStatusCard
        title="Your data"
        status="pending"
        statusLabel="Preparing"
        detail="We will email you when it is ready."
      />,
    );
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Preparing');
    expect(status).toHaveTextContent('We will email you when it is ready.');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('links to the ready archive as a download, its state written in the pill (WCAG 1.4.1)', () => {
    render(
      <ExportStatusCard
        title="Your data"
        status="ready"
        statusLabel="Ready"
        detail="ZIP, 2.4 MB."
        downloadLabel="Download the archive"
        href="/exports/1.zip"
      />,
    );
    const link = screen.getByRole('link', { name: 'Download the archive' });
    expect(link).toHaveAttribute('href', '/exports/1.zip');
    expect(link).toHaveAttribute('download');
    expect(screen.getByRole('status')).toHaveTextContent('Ready');
  });

  it('offers to try again after a failure', async () => {
    const onExport = vi.fn();
    render(
      <ExportStatusCard
        title="Your data"
        status="failed"
        statusLabel="Failed"
        detail="We could not prepare your archive."
        exportLabel="Try again"
        onExport={onExport}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Failed');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onExport).toHaveBeenCalledOnce();
  });

  it('keeps a blocked export focusable, says why and does not run it (WCAG 4.1.2)', async () => {
    const onExport = vi.fn();
    render(
      <ExportStatusCard
        title="Your data"
        status="idle"
        detail="A ZIP with everything you saved."
        exportLabel="Export my data"
        onExport={onExport}
        exportDisabled
        exportDisabledReason="You are offline. Connect to export."
      />,
    );
    const button = screen.getByRole('button', { name: 'Export my data' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription('You are offline. Connect to export.');
    await userEvent.click(button);
    expect(onExport).not.toHaveBeenCalled();
  });

  it('takes a second-level title when the cards are the sections of the page', () => {
    render(
      <ExportStatusCard
        title="Your data"
        headingLevel={2}
        status="pending"
        statusLabel="Preparing"
        detail="We will email you."
      />,
    );
    expect(screen.getByRole('heading', { name: 'Your data', level: 2 })).toBeInTheDocument();
  });
});
