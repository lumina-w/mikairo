import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tabs } from '@/components/molecules/tabs';
import { Dialog } from '@/components/organisms/dialog/dialog';
import { StepDialog } from '@/components/organisms/step-dialog/step-dialog';
import { partsOf } from '@/lib/fit-parts';
import { PartsProvider, type PartsWords } from '@/lib/parts-words';

const words: PartsWords = {
  firstPageReason: 'This is the first part',
  lastPageReason: 'This is the last part',
  name: 'Parts',
  nextLabel: 'Next part',
  pageLabel: (page) => `Part ${String(page)}`,
  previousLabel: 'Previous part',
  status: (page, count) => `Part ${String(page)} of ${String(count)}`,
};

/** Rows of a height, one under the other. */
const rows = (...heights: (number | 'heading')[]) => {
  let top = 0;
  return heights.map((height) => {
    const size = height === 'heading' ? 20 : height;
    const row = { bottom: top + size, heading: height === 'heading', top };
    top += size;
    return row;
  });
};

describe('partsOf', () => {
  it('fills each part up to the limit, in order', () => {
    expect(partsOf(rows(40, 40, 40, 40, 40), 100)).toEqual([[0, 1], [2, 3], [4]]);
  });

  it('keeps a heading with what follows it', () => {
    expect(partsOf(rows(80, 'heading', 60), 100)).toEqual([[0], [1, 2]]);
  });

  it('gives a row taller than the limit a part of its own', () => {
    expect(partsOf(rows(40, 300, 40), 100)).toEqual([[0], [1], [2]]);
  });
});

/** jsdom lays nothing out: a row is as tall as its `data-height`, and the body 200 px at most. */
function fakeLayout() {
  const off = (element: Element) => element.closest('[data-off-part]') !== null;
  const heightOf = (element: Element): number => {
    if (off(element)) return 0;
    const own = element.getAttribute('data-height');
    return own ? Number(own) : [...element.children].reduce((sum, item) => sum + heightOf(item), 0);
  };
  const topOf = (element: Element): number => {
    if (element.getAttribute('data-part') === 'body' || !element.parentElement) return 0;
    let top = topOf(element.parentElement);
    for (let item = element.previousElementSibling; item; item = item.previousElementSibling)
      top += heightOf(item);
    return top;
  };
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return heightOf(this);
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return Math.min(200, heightOf(this));
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return new DOMRect(0, topOf(this), 100, heightOf(this));
  });
}

function Content({ wrong = false }: { wrong?: boolean }) {
  return (
    <div>
      <div data-height="100">
        <input aria-label="Name" />
      </div>
      <div data-height="100">
        <input aria-label="Total" />
      </div>
      <div data-height="100">
        <input aria-label="Day" aria-invalid={wrong} />
      </div>
    </div>
  );
}

const draw = (wrong = false, provided = true) => {
  const dialog = (
    <Dialog open title="New plan" closeLabel="Close" onClose={() => undefined}>
      <Content wrong={wrong} />
    </Dialog>
  );
  return provided ? <PartsProvider words={words}>{dialog}</PartsProvider> : dialog;
};
const isOff = (name: string) => screen.getByLabelText(name).closest('[data-off-part]') !== null;

describe('a dialog split in parts', () => {
  beforeEach(fakeLayout);
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations');
    document.documentElement.style.removeProperty('--mk-motion-duration-sheet');
  });

  it('shows one part at a time and says which one', async () => {
    const user = userEvent.setup();
    render(draw());
    expect(screen.getByText('Part 1 of 3')).toBeInTheDocument();
    expect([isOff('Name'), isOff('Total'), isOff('Day')]).toEqual([false, true, true]);
    await user.click(screen.getByRole('button', { name: 'Next part' }));
    expect([isOff('Name'), isOff('Total'), isOff('Day')]).toEqual([true, false, true]);
  });

  it('splits a group that fits alone but not under its heading', () => {
    // 156 px of room: 150 px fit, but not with the 20 px of the heading that goes with them.
    render(
      <PartsProvider words={words}>
        <Dialog open title="Answers" closeLabel="Close" onClose={() => undefined}>
          <fieldset>
            <legend data-height="20">Areas</legend>
            <div>
              {['Health', 'Money', 'Home'].map((name) => (
                <div key={name} data-height="50">
                  <input aria-label={name} />
                </div>
              ))}
            </div>
          </fieldset>
          <div data-height="60">
            <input aria-label="Note" />
          </div>
        </Dialog>
      </PartsProvider>,
    );
    expect(screen.getByText('Part 1 of 2')).toBeInTheDocument();
    expect([isOff('Health'), isOff('Money'), isOff('Home')]).toEqual([false, false, true]);
  });

  it('keeps the tabs in every part and starts another tab on its first part', async () => {
    const user = userEvent.setup();
    const list = (name: string) => (
      <ul>
        {[1, 2, 3].map((item) => (
          <li key={item} data-height="100">
            <input aria-label={`${name} ${String(item)}`} />
          </li>
        ))}
      </ul>
    );
    render(
      <PartsProvider words={words}>
        <Dialog open title="Day" closeLabel="Close" onClose={() => undefined}>
          <Tabs
            aria-label="Kinds"
            invalidLabel="has errors"
            keepInParts
            items={[
              { value: 'a', label: 'Build', panel: list('Build') },
              { value: 'b', label: 'Quit', panel: list('Quit') },
            ]}
          />
        </Dialog>
      </PartsProvider>,
    );
    const moved: Element[] = [];
    HTMLElement.prototype.animate = function (this: HTMLElement) {
      moved.push(this);
      return { finished: Promise.resolve() } as unknown as Animation;
    };
    HTMLElement.prototype.getAnimations = () => [];
    document.documentElement.style.setProperty('--mk-motion-duration-sheet', '200ms');
    await user.click(screen.getByRole('button', { name: 'Next part' }));
    expect([isOff('Build 1'), isOff('Build 2')]).toEqual([true, false]);
    // Only the list slides: the tabs stay still while the part changes.
    expect(moved).toContain(screen.getByRole('tabpanel', { name: 'Build' }));
    expect(moved.some((item) => item.contains(screen.getByRole('tablist')))).toBe(false);
    expect(screen.getByRole('tablist').closest('[data-off-part]')).toBeNull();
    await user.click(screen.getByRole('tab', { name: 'Quit' }));
    await act(async () => Promise.resolve());
    expect(screen.getByText(/^Part 1 of/)).toBeInTheDocument();
  });

  it('goes to the part of a mistake that a save finds', async () => {
    const { rerender } = render(draw());
    rerender(draw(true));
    // The observer of the changes answers in a microtask.
    await act(async () => Promise.resolve());
    expect(isOff('Day')).toBe(false);
    expect(screen.getByText('Part 3 of 3')).toBeInTheDocument();
  });

  it('measures a step at the height its card is going to, not half way', () => {
    const resizing = {
      currentTime: 10,
      effect: { getComputedTiming: () => ({ endTime: 250 }) },
      id: 'soft-resize',
      playState: 'running',
    };
    HTMLElement.prototype.animate = () => ({ finished: Promise.resolve() }) as unknown as Animation;
    HTMLElement.prototype.getAnimations = function (this: HTMLElement) {
      return this.getAttribute('role') === 'dialog' ? [resizing as unknown as Animation] : [];
    };
    // The card is still low for its 150 px of fields, which fit once it has grown.
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() =>
      resizing.currentTime === 250 ? 150 : 50,
    );
    render(
      <PartsProvider words={words}>
        <StepDialog
          open
          title="New goal"
          closeLabel="Close"
          onClose={() => undefined}
          onSubmit={() => undefined}
          actions={null}
          progress={{ label: 'Step 1 of 2', name: 'Steps', step: 1, total: 2 }}
        >
          <div data-height="75">
            <input aria-label="Name" />
          </div>
          <div data-height="75">
            <input aria-label="Total" />
          </div>
        </StepDialog>
      </PartsProvider>,
    );
    expect(screen.queryByText(/^Part 1 of/)).toBeNull();
    expect(isOff('Total')).toBe(false);
    expect(resizing.currentTime).toBe(10);
  });

  it('scrolls as before when the product gives no words', () => {
    render(draw(false, false));
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(isOff('Day')).toBe(false);
  });
});
