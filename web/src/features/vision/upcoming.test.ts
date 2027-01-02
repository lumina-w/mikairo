import { describe, expect, it } from 'vitest';
import { byMonth, isSoon, upcomingEvents } from '@/features/vision/upcoming';
import type { Checkpoint, Objective, Vision } from '@/features/vision/use-vision';
import { example } from '@/mocks/examples';

const sample = example<Vision>('getVision').objectives[0]!;
const TODAY = '2027-05-10';

const checkpoint = (id: string, changes: Partial<Checkpoint> = {}): Checkpoint => ({
  ...sample.checkpoints[0]!,
  id,
  span: 'quarter',
  period_start: '2027-04-01',
  period_end: '2027-06-30',
  opens_on: '2027-03-01',
  state: 'open',
  ...changes,
});
const objective = (id: string, changes: Partial<Objective> = {}): Objective => ({
  ...sample,
  id,
  title: id,
  status: 'active',
  deadline: '2027-12-31',
  checkpoints: [],
  ...changes,
});
const seen = (objectives: Objective[]) =>
  upcomingEvents(objectives, TODAY).map(({ date, kind, quarter, items }) => [
    date,
    kind,
    quarter,
    items.map((item) => item.objective.id).join(),
  ]);

describe('upcomingEvents (flow 28, step 4)', () => {
  it('keeps one event per kind and day, in order', () => {
    const third = checkpoint('q3', {
      period_start: '2027-07-01',
      period_end: '2027-09-30',
      opens_on: '2027-06-30',
      state: 'locked',
    });
    expect(
      seen([
        objective('a', { deadline: '2027-06-30', checkpoints: [checkpoint('a2')] }),
        objective('b', { checkpoints: [third, checkpoint('b2')] }),
      ]),
    ).toEqual([
      ['2027-06-30', 'checkpoints_close', 2, 'a,b'],
      ['2027-06-30', 'quarter_opens', 3, 'b'],
      ['2027-06-30', 'deadline', undefined, 'a'],
      ['2027-09-30', 'checkpoints_close', 3, 'b'],
      ['2027-12-31', 'deadline', undefined, 'b'],
    ]);
  });

  it('leaves out what is closed or over, and a half-year never opens a quarter', () => {
    expect(
      seen([
        objective('dropped', { status: 'dropped', checkpoints: [checkpoint('x')] }),
        objective('late', {
          deadline: '2027-05-09',
          checkpoints: [
            checkpoint('reached', { state: 'reached' }),
            checkpoint('over', { period_end: '2027-03-31' }),
            checkpoint('half', {
              span: 'half_year',
              period_start: '2027-07-01',
              period_end: '2027-12-31',
              opens_on: '2027-06-01',
              state: 'locked',
            }),
          ],
        }),
      ]),
    ).toEqual([['2027-12-31', 'checkpoints_close', 4, 'late']]);
  });

  it('counts today, and a quarter that opened today is no longer to come', () => {
    expect(
      seen([
        objective('a', { deadline: TODAY, checkpoints: [checkpoint('q', { opens_on: TODAY })] }),
      ]),
    ).toEqual([
      [TODAY, 'deadline', undefined, 'a'],
      ['2027-06-30', 'checkpoints_close', 2, 'a'],
    ]);
  });
});

it('closes a month by its name, and a month never opens anything', () => {
  const june = checkpoint('june', {
    span: 'month',
    period_start: '2027-06-01',
    period_end: '2027-06-30',
    opens_on: '2027-05-29',
    state: 'locked',
  });
  const events = upcomingEvents([objective('a', { checkpoints: [june, checkpoint('q')] })], TODAY);
  expect(events.map(({ date, kind, month, quarter }) => [date, kind, month, quarter])).toEqual([
    ['2027-06-30', 'checkpoints_close', undefined, 2],
    ['2027-06-30', 'checkpoints_close', 6, 2],
    ['2027-12-31', 'deadline', undefined, undefined],
  ]);
});

it('is soon from seven days before', () => {
  expect(isSoon('2027-05-17', TODAY)).toBe(true);
  expect(isSoon('2027-05-18', TODAY)).toBe(false);
});

it('groups the events by month', () => {
  const events = upcomingEvents(
    [objective('a', { deadline: '2027-06-10', checkpoints: [checkpoint('q')] }), objective('b')],
    TODAY,
  );
  expect(byMonth(events).map(({ month, events: items }) => [month, items.length])).toEqual([
    ['2027-06', 2],
    ['2027-12', 1],
  ]);
});
