import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tabs } from '@/components/molecules/tabs/tabs';
import { Dialog } from '@/components/organisms/dialog/dialog';
import { StepDialog } from '@/components/organisms/step-dialog/step-dialog';
import { TreePicker } from '@/components/organisms/tree-picker/tree-picker';
import { enter } from '@/lib/soft-changes';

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
