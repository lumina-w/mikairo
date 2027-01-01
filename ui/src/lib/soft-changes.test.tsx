import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollapsibleSection } from '@/components/molecules/collapsible-section/collapsible-section';
import { Disclosure } from '@/components/molecules/disclosure/disclosure';
import { Tabs } from '@/components/molecules/tabs/tabs';
import { Dialog } from '@/components/organisms/dialog/dialog';
import { StepDialog } from '@/components/organisms/step-dialog/step-dialog';
import { TreePicker } from '@/components/organisms/tree-picker/tree-picker';
import { enter, useSoftHeight, useSoftRows } from '@/lib/soft-changes';

interface Played {
  element: Element;
  frames: Keyframe[];
  id: string | undefined;
}

/** jsdom animates nothing: this keeps what each element was asked to play, and never ends it. */
let played: Played[] = [];
let endAll: (() => void)[] = [];

const slides = () =>
  played.filter(({ frames }) => String(frames[0]?.transform ?? '').startsWith('translateX'));
const fromEnd = 'translateX(calc(1 * var(--mk-space-4)))';
const fromStart = 'translateX(calc(-1 * var(--mk-space-4)))';

function motion(duration: string) {
  const root = document.documentElement.style;
  root.setProperty('--mk-motion-duration-sheet', duration);
  root.setProperty('--mk-motion-reduced-fade', '150ms');
  root.setProperty('--mk-motion-easing-standard', 'linear');
}

beforeEach(() => {
  played = [];
  endAll = [];
  motion('250ms');
  const running = new Map<Element, Animation[]>();
  Object.assign(Element.prototype, {
    animate(this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      played.push({ element: this, frames, id: options.id });
      let end = () => {};
      const finished = new Promise<void>((resolve) => (end = resolve));
      endAll.push(end);
      const animation = {
        cancel: () => running.set(this, []),
        currentTime: 0,
        finished,
        id: options.id,
        playState: 'running',
      } as unknown as Animation;
      running.set(this, [...(running.get(this) ?? []), animation]);
      return animation;
    },
    getAnimations(this: Element) {
      return running.get(this) ?? [];
    },
  });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate');
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  document.documentElement.removeAttribute('style');
  document.querySelectorAll('[data-leaving]').forEach((item) => item.remove());
  vi.restoreAllMocks();
});

const tabs = [
  { label: 'Week', panel: 'The week', value: 'week' },
  { label: 'Month', panel: 'The month', value: 'month' },
];

describe('enter', () => {
  it('only fades under reduced motion (WCAG 2.3.3)', () => {
    motion('0ms');
    enter(document.body, 1);
    expect(played).toHaveLength(1);
    expect(played[0]?.frames).toEqual([{ opacity: 0 }, { opacity: 1 }]);
  });
});

describe('useSoftHeight', () => {
  function List({ items }: { items: string[] }) {
    const ref = useRef<HTMLDivElement>(null);
    useSoftHeight(ref, items.join());
    return <div ref={ref}>{items.length}</div>;
  }

  it('moves to the new height only when its content changes', () => {
    let height = 200;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => height);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly tell: () => void) {}
        observe() {
          this.tell();
        }
        disconnect() {}
      },
    );
    const { rerender } = render(<List items={['a', 'b']} />);
    rerender(<List items={['a', 'b']} />);
    expect(played).toHaveLength(0);
    height = 100;
    rerender(<List items={['a']} />);
    vi.unstubAllGlobals();
    expect(played.map(({ frames }) => frames.map((frame) => frame.height))).toEqual([
      ['200px', '100px'],
    ]);
  });
});

describe('useSoftRows', () => {
  function Table({ open }: { open: boolean }) {
    const ref = useRef<HTMLTableElement>(null);
    const leaving = useSoftRows(ref, [{ key: 'health', open }]).includes('health');
    return (
      <table ref={ref}>
        <tbody data-group="health">
          <tr>
            <th>Health</th>
          </tr>
          {(open || leaving) && (
            <tr inert={leaving}>
              <td>
                <div data-fold="">Read</div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    );
  }
  const heights = () => played.map(({ frames }) => frames.map(({ height }) => height));
  let height = 52;

  beforeEach(() => {
    height = 52;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => height);
  });

  it('unfolds the rows of the group that opens, and plays nothing at first', () => {
    const { rerender } = render(<Table open={false} />);
    expect(played).toHaveLength(0);
    rerender(<Table open />);
    expect(heights()).toEqual([['0px', '52px']]);
  });

  it('keeps the rows inert while they fold and takes them out at the end', async () => {
    const { rerender } = render(<Table open />);
    rerender(<Table open={false} />);
    expect(heights()).toEqual([['52px', '0px']]);
    expect(screen.getByText('Read').closest('tr')).toHaveAttribute('inert');
    act(() => endAll.forEach((end) => end()));
    await waitFor(() => expect(screen.queryByText('Read')).not.toBeInTheDocument());
  });

  it('goes back from where it is when the group opens half way', () => {
    const { rerender } = render(<Table open />);
    rerender(<Table open={false} />);
    height = 20;
    rerender(<Table open />);
    expect(heights().at(-1)?.[0]).toBe('20px');
    expect(screen.getByText('Read').closest('tr')).not.toHaveAttribute('inert');
  });

  it('only fades what opens under reduced motion, and closes at once (WCAG 2.3.3)', () => {
    motion('0ms');
    const { rerender } = render(<Table open={false} />);
    rerender(<Table open />);
    expect(played.map(({ frames }) => frames)).toEqual([[{ opacity: 0 }, { opacity: 1 }]]);
    rerender(<Table open={false} />);
    expect(played).toHaveLength(1);
    expect(screen.queryByText('Read')).not.toBeInTheDocument();
  });
});

describe('Tabs', () => {
  it('slides the panel in from the side of its tab', async () => {
    const user = userEvent.setup();
    render(<Tabs aria-label="Views" invalidLabel="has errors" items={tabs} />);
    expect(played).toHaveLength(0);
    await user.click(screen.getByRole('tab', { name: 'Month' }));
    expect(slides()).toHaveLength(1);
    expect(slides()[0]?.element).toBe(screen.getByText('The month'));
    expect(slides()[0]?.frames[0]?.transform).toBe(fromEnd);
    await user.click(screen.getByRole('tab', { name: 'Week' }));
    expect(slides()[1]?.element).toBe(screen.getByText('The week'));
    expect(slides()[1]?.frames[0]?.transform).toBe(fromStart);
  });

  it('slides when the product changes the selected tab', () => {
    const draw = (value: string) => (
      <Tabs aria-label="Views" invalidLabel="has errors" items={tabs} value={value} />
    );
    const { rerender } = render(draw('week'));
    rerender(draw('month'));
    expect(slides()).toHaveLength(1);
  });
});

describe('StepDialog', () => {
  it('slides forward on Next and backward on Back', () => {
    const draw = (step: number) => (
      <StepDialog
        open
        title="New goal"
        closeLabel="Close"
        onClose={() => {}}
        onSubmit={() => {}}
        actions={null}
        progress={{ label: `Step ${String(step)} of 2`, name: 'Steps', step, total: 2 }}
      >
        <p key={step}>{`Fields ${String(step)}`}</p>
      </StepDialog>
    );
    const { rerender } = render(draw(1));
    rerender(draw(2));
    rerender(draw(1));
    expect(slides().map(({ frames }) => frames[0]?.transform)).toEqual([fromEnd, fromStart]);
    expect(slides()[0]?.element).toBe(screen.getByRole('group', { name: 'Step 1 of 2' }));
  });
});

describe('the height of a StepDialog', () => {
  const draw = (step: number) => (
    <StepDialog
      open
      title="New goal"
      closeLabel="Close"
      onClose={() => {}}
      onSubmit={() => {}}
      actions={null}
      progress={{ label: `Step ${String(step)} of 2`, name: 'Steps', step, total: 2 }}
    >
      <p key={step}>{`Fields ${String(step)}`}</p>
    </StepDialog>
  );
  const heights = () =>
    played
      .filter(({ element, id }) => id === 'soft-resize' && element === screen.getByRole('dialog'))
      .map(({ frames }) => frames.map((frame) => frame.height));
  const changeStep = async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() =>
      screen.queryByText('Fields 2') ? 300 : 500,
    );
    const { rerender } = render(draw(1));
    rerender(draw(2));
    await act(async () => {});
  };

  it('goes from the one of a step to the one of the next', async () => {
    await changeStep();
    expect(heights()).toEqual([['500px', '300px']]);
  });

  it('changes at once under reduced motion (WCAG 2.3.3)', async () => {
    motion('0ms');
    await changeStep();
    expect(heights()).toEqual([]);
  });
});

describe('TreePicker', () => {
  it('slides into an area and back out of it', async () => {
    const user = userEvent.setup();
    render(
      <TreePicker
        legend="Where"
        areas={[
          {
            categories: [{ key: 'body', name: 'Body', subcategories: [] }],
            key: 'health',
            name: 'Health',
          },
        ]}
        labels={{
          backToAreas: 'Back to areas',
          backToCategories: 'Back to categories',
          build: 'Build',
          other: 'Other',
          quit: 'Quit',
        }}
        onOther={() => {}}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Health/ }));
    expect(slides()[0]?.frames[0]?.transform).toBe(fromEnd);
    await user.click(screen.getByRole('button', { name: 'Back to areas' }));
    expect(slides()[1]?.frames[0]?.transform).toBe(fromStart);
  });
});

function Example() {
  const [more, setMore] = useState(false);
  return (
    <Dialog open title="Log" closeLabel="Close" onClose={() => {}}>
      <input aria-label="Amount" />
      <button type="button" onClick={() => setMore(true)}>
        More
        {more && <span data-testid="mark">Done</span>}
      </button>
      {more && (
        <div data-testid="outer">
          <p>Note</p>
        </div>
      )}
    </Dialog>
  );
}

describe('Dialog', () => {
  it('fades in what appears, once, and leaves the inside of a control alone', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'More' }));
    await act(async () => {});
    const fades = played.filter(({ id }) => id === 'soft-enter');
    expect(fades.map(({ element }) => element)).toEqual([screen.getByTestId('outer')]);
    expect(fades[0]?.frames[0]).toEqual({ opacity: 0 });
  });

  it('grows from the height on screen to the new one', async () => {
    const user = userEvent.setup();
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() =>
      screen.queryByText('Note') ? 300 : 200,
    );
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'More' }));
    await act(async () => {});
    const card = played.find(({ element }) => element === screen.getByRole('dialog'));
    expect(card?.frames).toEqual([{ height: '200px' }, { height: '300px' }]);
  });

  it('leaves a picture that fades, unreachable and with what the person typed', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <StrictMode>
        <Example />
      </StrictMode>,
    );
    await user.type(screen.getByLabelText('Amount'), '12');
    // Strict mode mounts twice, which must not look like a closed dialog.
    expect(document.querySelector('[data-leaving]')).toBeNull();
    unmount();
    await act(async () => {});
    expect(screen.queryByRole('dialog')).toBeNull();
    const pictures = [...document.querySelectorAll<HTMLElement>('[data-leaving]')];
    expect(pictures).toHaveLength(2);
    for (const picture of pictures) {
      expect(picture).toHaveAttribute('aria-hidden', 'true');
      expect(picture.inert).toBe(true);
      expect(picture.querySelector('[id]')).toBeNull();
    }
    expect(pictures[1]?.querySelector('input')?.value).toBe('12');
    await act(async () => endAll.forEach((end) => end()));
    expect(document.querySelector('[data-leaving]')).toBeNull();
  });
});

describe('what unfolds in place', () => {
  const folds = () => played.filter(({ id }) => id === 'soft-fold');

  it('unfolds a region and keeps it until it has folded back', async () => {
    const user = userEvent.setup();
    render(<Disclosure label="Done">Two tasks</Disclosure>);
    const button = screen.getByRole('button', { name: 'Done' });
    const region = screen.getByText('Two tasks');
    expect(region).not.toBeVisible();
    await user.click(button);
    expect(region).toBeVisible();
    expect(folds()).toHaveLength(1);
    expect(folds()[0]?.frames[0]).toMatchObject({ height: '0px', opacity: 0 });

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(folds()).toHaveLength(2);
    // It is still on screen, out of reach, until it ends.
    expect(region).toBeVisible();
    expect(region.inert).toBe(true);
    await act(async () => endAll.forEach((end) => end()));
    expect(region).not.toBeVisible();
    expect(region.inert).toBe(false);
  });

  it('opens and closes at once under reduced motion', async () => {
    motion('0ms');
    const user = userEvent.setup();
    render(<Disclosure label="Done">Two tasks</Disclosure>);
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Two tasks')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Two tasks')).not.toBeVisible();
    expect(folds()).toEqual([]);
  });

  it('draws the rest of a section until it has shrunk', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    const user = userEvent.setup();
    const items = ['One', 'Two', 'Three'].map((name) => <li key={name}>{name}</li>);
    render(
      <CollapsibleSection
        title="Tasks"
        limit={1}
        groups={[{ key: 'all', items }]}
        moreLabel={(count) => `${String(count)} more`}
        lessLabel="Less"
      />,
    );
    await user.click(screen.getByRole('button', { name: '2 more' }));
    expect(screen.getByText('Three')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Less' }));
    expect(screen.getByText('Three')).toBeInTheDocument();
    expect(scrolled).not.toHaveBeenCalled();
    await act(async () => endAll.forEach((end) => end()));
    expect(screen.queryByText('Three')).toBeNull();
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(screen.getByText('One')).toBeInTheDocument();
  });
});
