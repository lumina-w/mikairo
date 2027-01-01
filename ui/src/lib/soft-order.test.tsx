import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { settledBox, useSoftOrder } from '@/lib/soft-order';

interface Played {
  cancelled: boolean;
  element: HTMLElement;
  end: () => void;
  frames: Keyframe[];
}
let played: Played[] = [];

const ROW = 40;
/** jsdom lays nothing out: every row is 40 px high, in the order of the page, and groups fold. */
function topOf(element: Element): number {
  const all = [...document.querySelectorAll('[data-line], li')].filter(
    (row) => !row.closest('[hidden], [data-leaving]'),
  );
  const first = element.matches('[data-box]')
    ? undefined
    : [element, ...element.querySelectorAll('*')];
  return first ? all.findIndex((row) => first.includes(row)) * ROW : 0;
}

function motion(duration: string) {
  const root = document.documentElement.style;
  root.setProperty('--mk-motion-duration-sheet', duration);
  root.setProperty('--mk-motion-reduced-fade', '150ms');
}

beforeEach(() => {
  played = [];
  motion('250ms');
  vi.stubGlobal(
    'DOMRect',
    class {
      constructor(
        public x: number,
        public y: number,
        public width: number,
        public height: number,
      ) {}
    },
  );
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const hidden = this.closest('[hidden]');
    const shift = Number(/, (-?[\d.]+)px/.exec((this as HTMLElement).style.transform)?.[1] ?? 0);
    return {
      height: hidden ? 0 : ROW,
      width: hidden ? 0 : 300,
      x: 0,
      y: hidden ? 0 : topOf(this) + shift,
    } as DOMRect;
  });
  Object.assign(Element.prototype, {
    animate(this: HTMLElement, frames: Keyframe[]) {
      let end = () => {};
      const finished = new Promise<void>((resolve) => (end = resolve));
      const play: Played = { cancelled: false, element: this, end, frames };
      played.push(play);
      return { cancel: () => (play.cancelled = true), finished };
    },
    getAnimations: () => [],
  });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate');
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  document.documentElement.removeAttribute('style');
  document.querySelectorAll('[data-leaving]').forEach((item) => item.remove());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

interface Group {
  closed?: boolean;
  key: string;
  rows: string[];
}

function List({ groups, off = false }: { groups: Group[]; off?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useSoftOrder(ref, off ? undefined : JSON.stringify(groups), (box) =>
    [...box.querySelectorAll<HTMLElement>('section')].flatMap((group) => [
      { element: group, key: group.id },
      ...[...group.querySelectorAll('li')].map((element) => ({
        cover: group.querySelector('[data-line]'),
        element,
        inside: group.id,
        key: element.textContent,
      })),
    ]),
  );
  return (
    <div ref={ref} data-box="">
      {groups.map(({ closed = false, key, rows }) => (
        <section key={key} id={key}>
          <p data-line="">{`${key} group`}</p>
          <ul hidden={closed}>
            {rows.map((row) => (
              <li key={row}>
                <button type="button">{row}</button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const slides = () =>
  played
    .filter(({ frames }) => String(frames[0]?.transform ?? '').startsWith('translate'))
    .map(({ element, frames }) => [element.id || element.textContent, frames[0]?.transform]);

describe('useSoftOrder', () => {
  it('slides the row that moved and the one that makes room, and keeps the focus (WCAG 2.4.3)', () => {
    const { rerender } = render(<List groups={[{ key: 'a', rows: ['One', 'Two'] }]} />);
    expect(played).toEqual([]);
    screen.getByRole('button', { name: 'Two' }).focus();
    rerender(<List groups={[{ key: 'a', rows: ['Two', 'One'] }]} />);
    expect(slides()).toEqual([
      ['Two', 'translate(0px, 40px)'],
      ['One', 'translate(0px, -40px)'],
    ]);
    expect(screen.getByRole('button', { name: 'Two' })).toHaveFocus();
  });

  it('slides a whole group and not its rows a second time', () => {
    const a = { key: 'a', rows: ['One'] };
    const b = { key: 'b', rows: ['Two'] };
    const { rerender } = render(<List groups={[a, b]} />);
    rerender(<List groups={[b, a]} />);
    expect(slides()).toEqual([
      ['b', 'translate(0px, 80px)'],
      ['a', 'translate(0px, -80px)'],
    ]);
  });

  it('takes a row to the line of the closed group it went to, as a picture out of reach', async () => {
    const { rerender } = render(
      <List
        groups={[
          { key: 'a', rows: ['One', 'Two'] },
          { closed: true, key: 'done', rows: [] },
        ]}
      />,
    );
    rerender(
      <List
        groups={[
          { key: 'a', rows: ['Two'] },
          { closed: true, key: 'done', rows: ['One'] },
        ]}
      />,
    );
    const picture = document.querySelector<HTMLElement>('[data-leaving]')!;
    expect(picture).toHaveTextContent('One');
    expect(picture).toHaveAttribute('aria-hidden', 'true');
    const play = played.find(({ element }) => element === picture)!;
    expect(play.frames[1]).toEqual({ opacity: 0, transform: 'translate(0px, 40px)' });
    play.end();
    await vi.waitFor(() => expect(picture).not.toBeInTheDocument());
  });

  it('fades in a new row', () => {
    const { rerender } = render(<List groups={[{ key: 'a', rows: ['One'] }]} />);
    rerender(<List groups={[{ key: 'a', rows: ['One', 'Two'] }]} />);
    expect(played.map(({ element, frames }) => [element.textContent, frames])).toEqual([
      ['Two', [{ opacity: 0 }, { opacity: 1 }]],
    ]);
  });

  it('moves nothing under reduced motion (WCAG 2.3.3), nor in a list that does not play', () => {
    motion('0ms');
    const { rerender, unmount } = render(<List groups={[{ key: 'a', rows: ['One', 'Two'] }]} />);
    rerender(<List groups={[{ key: 'a', rows: ['Two', 'One'] }]} />);
    expect(played).toEqual([]);
    unmount();
    motion('250ms');
    const still = render(<List off groups={[{ key: 'a', rows: ['One', 'Two'] }]} />);
    still.rerender(<List off groups={[{ key: 'a', rows: ['Two', 'One'] }]} />);
    expect(played).toEqual([]);
  });

  it('goes on from where a row is when it moves again, and tells its place to a drag', async () => {
    const { rerender } = render(<List groups={[{ key: 'a', rows: ['One', 'Two'] }]} />);
    rerender(<List groups={[{ key: 'a', rows: ['Two', 'One'] }]} />);
    const one = screen.getByText('One').closest('li')!;
    // Half way: 20 px over the place it goes to.
    one.style.transform = 'translate(0px, -20px)';
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) =>
        ({
          getPropertyValue: (name: string) =>
            name === '--mk-motion-duration-sheet' ? '250ms' : '',
          transform: element === one ? 'matrix(1, 0, 0, 1, 0, -20)' : 'none',
        }) as unknown as CSSStyleDeclaration,
    );
    expect(one.getBoundingClientRect().y).toBe(60);
    expect(settledBox(one).y).toBe(80);
    const [, first] = played;
    played = [];
    rerender(<List groups={[{ key: 'a', rows: ['One', 'Two'] }]} />);
    expect(first?.cancelled).toBe(true);
    expect(slides()).toContainEqual(['One', 'translate(0px, 20px)']);
  });
});
