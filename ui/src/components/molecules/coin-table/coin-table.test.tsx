import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CoinTable,
  coinTableResults,
  type CoinTableLabels,
  type CoinTableRow,
} from '@/components/molecules/coin-table';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const rows: CoinTableRow[] = [
  { id: 'daily', label: 'Daily', coins: { minimum: 2, partial: 4, target: 6, failed: -4 } },
  { id: 'weekly', label: 'Weekly', coins: { minimum: 6, partial: 12, target: 18, failed: -12 } },
];

const labels: CoinTableLabels = {
  amount: (coins) => (coins < 0 ? `${-coins} coins taken` : `${coins} coins earned`),
  frequency: 'Frequency',
  minimum: 'Minimum',
  partial: 'Partial',
  target: 'Target',
  failed: 'Failed',
};

const caption = 'Coins by frequency and result';

describe('CoinTable', () => {
  it('renders on the server as a table', () => {
    const html = renderToStaticMarkup(<CoinTable caption={caption} labels={labels} rows={rows} />);
    expect(html).toContain('<table');
    expect(html).toContain('Weekly');
  });

  it('is a captioned table with column and row headers (WCAG 1.3.1)', () => {
    render(<CoinTable caption={caption} labels={labels} rows={rows} />);
    const table = screen.getByRole('table', { name: caption });
    const columns = within(table).getAllByRole('columnheader');
    expect(columns.map((header) => header.textContent)).toEqual([
      'Frequency',
      'Minimum',
      'Partial',
      'Target',
      'Failed',
    ]);
    for (const header of columns) expect(header).toHaveAttribute('scope', 'col');
    const rowHeaders = within(table).getAllByRole('rowheader');
    expect(rowHeaders.map((header) => header.textContent)).toEqual(['Daily', 'Weekly']);
    for (const header of rowHeaders) expect(header).toHaveAttribute('scope', 'row');
  });

  it('shows each amount as a signed CoinAmount named by the amount label (WCAG 1.1.1)', () => {
    render(<CoinTable caption={caption} labels={labels} rows={rows} />);
    const daily = screen.getByRole('row', { name: /Daily/ });
    const amounts = within(daily).getAllByRole('img');
    expect(amounts.map((amount) => amount.getAttribute('aria-label'))).toEqual([
      '2 coins earned',
      '4 coins earned',
      '6 coins earned',
      '4 coins taken',
    ]);
  });

  it('puts the sign on every amount, so the colour never says earned or taken alone (WCAG 1.4.1)', () => {
    render(<CoinTable caption={caption} labels={labels} rows={rows} locale="en" />);
    const weekly = screen.getByRole('row', { name: /Weekly/ });
    const cells = within(weekly).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual(['+6', '+12', '+18', '-12']);
    expect(within(cells[3] as HTMLElement).getByRole('img')).toHaveAttribute('data-sign', 'spend');
  });

  it('keeps the columns in the order minimum, partial, target, failed', () => {
    expect(coinTableResults).toEqual(['minimum', 'partial', 'target', 'failed']);
  });

  it('scrolls sideways inside its own focusable region, never the page (WCAG 1.4.10, 2.1.1)', async () => {
    const user = userEvent.setup();
    render(<CoinTable caption={caption} labels={labels} rows={rows} />);
    const region = screen.getByRole('region', { name: caption });
    expect(region).toHaveClass('relative', 'overflow-x-auto', 'w-full', 'min-w-0');
    await user.tab();
    expect(region).toHaveFocus();
    const rowHeader = screen.getByRole('rowheader', { name: 'Daily' });
    expect(rowHeader).toHaveClass('sticky', 'start-0', 'bg-surface');
  });

  it('draws the focus outline of the region (WCAG 2.4.7)', () => {
    render(<CoinTable caption={caption} labels={labels} rows={rows} />);
    expect(screen.getByRole('region', { name: caption })).toHaveClass(
      'focus-visible:outline-action',
      'focus-visible:outline-solid',
    );
  });

  it('keeps the headers at 4.5:1 on surface, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted', 'reward-text'] as const)
        expect(
          contrastRatio(color[text], color.surface),
          `${text} on surface in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('formats the numbers for the locale', () => {
    render(
      <CoinTable
        caption={caption}
        labels={labels}
        locale="es-CO"
        rows={[
          {
            id: 'large',
            label: 'Large',
            coins: { minimum: 12000, partial: 24000, target: 36000, failed: -24000 },
          },
        ]}
      />,
    );
    expect(screen.getByRole('row', { name: /Large/ })).toHaveTextContent('+12.000');
  });
});
