import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ObjectiveSummaryDialog } from '@/features/vision/objective-summary-dialog';
import type { Vision } from '@/features/vision/use-vision';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const guitar = example<Vision>('getVision').objectives[0]!;

function open(props: { editable?: boolean } = {}) {
  const onClose = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ObjectiveSummaryDialog
          objectiveId={guitar.id}
          title={guitar.title}
          onClose={onClose}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), onClose };
}

beforeEach(async () => {
  mockSession.signedIn = true;
  resetMockVision();
  await wipeLocalData();
});

describe('the summary of an objective', () => {
  it('says why it matters and leads to its page', async () => {
    const { user, onClose } = open();
    const dialog = within(await screen.findByRole('dialog', { name: guitar.title }));
    expect(await dialog.findByText(guitar.why)).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    const page = dialog.getByRole('link', { name: 'Ver detalle completo' });
    expect(page).toHaveAttribute('href', `/vision/objectives/${guitar.id}`);
    await user.click(page);
    expect(onClose).toHaveBeenCalled();
  });

  it('lists its checkpoints with how each one stands', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('tab', { name: 'Por periodo' }));
    const list = within(await screen.findByRole('list', { name: 'Objetivos por periodo' }));
    expect(list.getAllByRole('listitem')).toHaveLength(guitar.checkpoints.length);
  });

  it('is edited only where the page allows it', async () => {
    open({ editable: true });
    expect(await screen.findByRole('button', { name: 'Editar' })).toBeInTheDocument();
  });

  it('says it could not be read and lets the person try again', async () => {
    server.use(
      http.get(
        '/objectives/{id}',
        () => HttpResponse.json(problem(500, 'server_error', 'Failed'), { status: 500 }) as never,
      ),
    );
    open();
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
