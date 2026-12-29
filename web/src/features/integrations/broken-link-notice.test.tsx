import { screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { BrokenLinkNotice } from '@/features/integrations/broken-link-notice';
import { mockSession } from '@/mocks/state';
import { formDialogOf } from '@/shared/hooks/use-form-dialog';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

/** The form open over the page. */
function Where() {
  return <output aria-label="form">{formDialogOf(useLocation().state)?.form}</output>;
}

describe('broken calendar link (R14)', () => {
  it('offers another series or archiving, never free (R6), and has no close button', async () => {
    const { user } = renderUi(
      <>
        <Routes>
          <Route path="*" element={<BrokenLinkNotice habitId="h1" habitTitle="Deep work" />} />
        </Routes>
        <Where />
      </>,
      { route: '/habits/h1' },
    );
    expect(
      screen.getByText('El bloque de Deep work ya no existe en tu calendario'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /libre/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Archivar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cerrar|Descartar/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Vincular a otra serie' }));
    expect(screen.getByLabelText('form')).toHaveTextContent('/habits/h1/edit');
  });
});
