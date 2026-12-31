import { screen, within } from '@testing-library/react';

/** The steps of the breadcrumb of a Vision page, as `[label, address]`. */
export async function trailOf(): Promise<(string | null)[][]> {
  const trail = await screen.findByRole('navigation', { name: 'Dónde está esta página' });
  return within(trail)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);
}
