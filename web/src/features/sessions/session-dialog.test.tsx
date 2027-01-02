import { dismissToast, Toaster } from '@mikairo/ui';
import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionDialog } from '@/features/sessions/session-dialog';
import { useSessionStore } from '@/features/sessions/session-store';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { expectNoAxeViolations } from '@/test/axe';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type Preset = components['schemas']['FocusPreset'];
type User = components['schemas']['User'];

const server = setupMockServer();
const presets = example<{ results: Preset[] }>('listFocusPresets');
const short = presets.results[0]!;
const long: Preset = {
  ...short,
  id: 'a1b2c3d4-0000-4000-8000-000000000050',
  name: '50/10',
  work_minutes: 50,
  break_minutes: 10,
  cycles: 2,
};
const write = { id: '5b4c3d2e-1f0a-4987-a654-32fedcba9876', title: 'Escribir' };
const study = { id: '6b4c3d2e-1f0a-4987-a654-32fedcba9877', title: 'Estudiar' };

function open(habits = [write]) {
  const onClose = vi.fn();
  const onLeave = vi.fn();
  const view = renderUi(
    <>
      <SessionDialog habits={habits} onClose={onClose} onLeave={onLeave} />
      <Toaster label="Notificaciones" />
    </>,
  );
  return { ...view, onClose, onLeave };
}

/** The button once it can start: it is another element than the disabled one. */
const startButton = () =>
  waitFor(() => {
    const button = screen.getByRole('button', { name: 'Empezar enfoque' });
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
    return button;
  });

beforeEach(async () => {
  dismissToast();
  await wipeLocalData();
  mockSession.signedIn = true;
  useSessionStore.setState({ active: null, restored: true });
  server.use(
    http.get('/me', () =>
      HttpResponse.json({ ...example<User>('getMe'), default_focus_preset: long.id }),
    ),
    http.get('/focus/presets', () =>
      HttpResponse.json({ ...presets, count: 2, results: [short, long] } as never),
    ),
    http.get('/focus/current-block', ({ query }) =>
      HttpResponse.json({
        habit: query.get('habit') ?? '',
        overlaps_with: null,
        instance: {
          id: 'block-1',
          series: 'd18d9fa0-1c2e-4fd0-8b5c-6d7e8f9a0b1c',
          title: 'Bloque',
          start_at: new Date(Date.now() - 600_000).toISOString(),
          end_at: new Date(Date.now() + 7_200_000).toISOString(),
          is_all_day: false,
          status: 'confirmed',
          linked_habits: [write.id],
        },
      }),
    ),
  );
});

describe('a focus session over the page (flow 16)', { timeout: 20000 }, () => {
  it('goes from its preparation, on the default timer, to its summary', async () => {
    const { user, onClose } = open();
    expect(await screen.findByText('Paso 1 de 3: Preparar')).toBeInTheDocument();
    expect(await screen.findByText('Temporizador: 50/10')).toBeInTheDocument();
    await user.click(await startButton());
    expect(await screen.findByText('Paso 2 de 3: Enfoque')).toBeInTheDocument();
    // Nothing in a running session leads out of it.
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(useSessionStore.getState().active).toMatchObject({
      habitId: write.id,
      presetId: long.id,
      config: { work_minutes: 50, break_minutes: 10, cycles: 2 },
    });
    await expectNoAxeViolations(document.body);
    await user.click(screen.getByRole('button', { name: 'Terminar y guardar' }));
    expect(await screen.findByText('Paso 3 de 3: Resumen')).toBeInTheDocument();
    await user.type(await screen.findByRole('textbox', { name: /Nota/ }), 'Buen avance');
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(onClose).toHaveBeenCalled();
    await waitFor(async () =>
      expect(await db.focus_sessions.toArray()).toMatchObject([
        { habit: write.id, note: 'Buen avance' },
      ]),
    );
  });

  it('steps aside while the plan is chosen, and comes back with it', async () => {
    const { user } = open();
    await startButton();
    await user.click(screen.getByRole('button', { name: 'Añadir del backlog' }));
    const sheet = await screen.findByRole('dialog', { name: 'Añadir del backlog' });
    await waitFor(() => expect(screen.getAllByRole('dialog', { hidden: true })).toEqual([sheet]));
    const [item] = await within(sheet).findAllByRole('checkbox');
    await user.click(item as HTMLElement);
    await user.click(within(sheet).getByRole('button', { name: /^Añadir 1/ }));
    expect(await screen.findByText('Paso 1 de 3: Preparar')).toBeInTheDocument();
    await user.click(await startButton());
    await screen.findByText('Paso 2 de 3: Enfoque');
    expect(await db.session_plan_items.toArray()).toHaveLength(1);
  });

  it('changes the timer for this session only', async () => {
    const { user } = open();
    await screen.findByText('Temporizador: 50/10');
    await user.click(screen.getByRole('button', { name: 'Cambiar' }));
    await user.click(await screen.findByRole('radio', { name: /25\/5/ }));
    await user.click(await startButton());
    await waitFor(() =>
      expect(useSessionStore.getState().active).toMatchObject({ presetId: short.id }),
    );
  });

  it('asks before it leaves a running session, and closes freely before and after', async () => {
    const { user, onClose, onLeave } = open();
    await startButton();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(await startButton());
    await screen.findByText('Paso 2 de 3: Enfoque');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.click(screen.getByRole('button', { name: 'Salir sin guardar' }));
    expect(onLeave).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().active).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Terminar y guardar' }));
    await screen.findByText('Paso 3 de 3: Resumen');
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onLeave).toHaveBeenCalledTimes(2);
  });

  it('shows the summary of a session that ends on its own', async () => {
    const { user } = open();
    await user.click(await startButton());
    await screen.findByText('Paso 2 de 3: Enfoque');
    await act(async () => {
      await useSessionStore.getState().end();
    });
    expect(await screen.findByText('Paso 3 de 3: Resumen')).toBeInTheDocument();
  });

  it('asks which habit a block with several counts for', async () => {
    const { user } = open([write, study]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Paso 1 de 4: Hábito')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Estudiar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    await user.click(await startButton());
    await waitFor(() => expect(useSessionStore.getState().active?.habitId).toBe(study.id));
  });
});
