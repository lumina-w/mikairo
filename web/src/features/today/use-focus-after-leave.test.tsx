import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TodaySection } from '@/features/today/today-section';
import { useFocusAfterLeave } from '@/features/today/use-focus-after-leave';
import { renderUi } from '@/test/render';

/** A section whose items leave when their button is pressed, or when a dialog of theirs says so. */
function Section({ dialog = false }: { dialog?: boolean }) {
  const [names, setNames] = useState(['A', 'B', 'C']);
  const [open, setOpen] = useState<string>();
  useFocusAfterLeave('tasks');
  const leave = (name: string) => setNames((now) => now.filter((other) => other !== name));
  return (
    <>
      <TodaySection
        id="tasks"
        title="Tareas"
        showAll
        filters={[{ key: 'x', label: 'x', removeLabel: 'Quitar x', onRemove: () => undefined }]}
        filtersLabel="Filtros activos"
        action={<button type="button">Filtrar</button>}
        groups={[
          {
            key: 'all',
            items: names.map((name) => (
              <li key={name}>
                <button type="button">Abrir {name}</button>
                <button type="button" onClick={() => (dialog ? setOpen(name) : leave(name))}>
                  Hecha {name}
                </button>
              </li>
            )),
          },
        ]}
      />
      {open ? (
        <div role="dialog" aria-label="Aportar">
          <button
            type="button"
            onClick={() => {
              leave(open);
              setOpen(undefined);
            }}
          >
            Guardar
          </button>
        </div>
      ) : null}
    </>
  );
}

const button = (name: string) => screen.getByRole('button', { name });

describe('the focus after an item leaves its section', () => {
  it('goes to the same control of the next item, back from the last, then to the filters', async () => {
    const user = userEvent.setup();
    renderUi(<Section />);
    await user.click(button('Hecha B'));
    expect(button('Hecha C')).toHaveFocus();
    await user.click(button('Hecha C'));
    expect(button('Hecha A')).toHaveFocus();
    await user.click(button('Hecha A'));
    expect(button('Filtrar')).toHaveFocus();
  });

  it('counts a dialog opened from the item as the item', async () => {
    const user = userEvent.setup();
    renderUi(<Section dialog />);
    await user.click(button('Hecha A'));
    await user.click(button('Guardar'));
    expect(button('Hecha B')).toHaveFocus();
  });

  it('leaves the focus where the person took it', async () => {
    const user = userEvent.setup();
    renderUi(
      <>
        <Section />
        <button type="button">Fuera</button>
      </>,
    );
    await user.click(button('Hecha A'));
    await user.click(button('Fuera'));
    expect(button('Fuera')).toHaveFocus();
  });
});
