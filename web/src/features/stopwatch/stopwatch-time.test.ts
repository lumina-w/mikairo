import { describe, expect, it } from 'vitest';
import {
  elapsedSeconds,
  isTimed,
  measuredMinutes,
  pausedSecondsAt,
} from '@/features/stopwatch/stopwatch-time';

const start = '2026-11-09T10:00:00.000Z';
const at = (seconds: number) => Date.parse(start) + seconds * 1000;

describe('stopwatch time (flow 09, R13)', () => {
  it('measures from the start, without the finished pauses', () => {
    const run = { started_at: start, paused_at: null, paused_seconds: 30, stopped_at: null };
    expect(elapsedSeconds(run, at(130))).toBe(100);
  });

  it('stops counting during the current pause', () => {
    const run = {
      started_at: start,
      paused_at: new Date(at(60)).toISOString(),
      paused_seconds: 0,
      stopped_at: null,
    };
    expect(elapsedSeconds(run, at(60))).toBe(60);
    expect(elapsedSeconds(run, at(600))).toBe(60);
    expect(pausedSecondsAt(run, at(600))).toBe(540);
  });

  it('ends at the stop instant', () => {
    const run = {
      started_at: start,
      paused_at: null,
      paused_seconds: 0,
      stopped_at: new Date(at(90)).toISOString(),
    };
    expect(elapsedSeconds(run, at(5000))).toBe(90);
  });

  it('rounds the minutes half up, at least one and at most a day', () => {
    expect(measuredMinutes(29)).toBe(1);
    expect(measuredMinutes(89)).toBe(1);
    expect(measuredMinutes(90)).toBe(2);
    expect(measuredMinutes(150)).toBe(3);
    expect(measuredMinutes(3 * 86_400)).toBe(1440);
  });

  it('times only active free habits counted in minutes', () => {
    const base = {
      status: 'active',
      link_type: 'free',
      unit: 'minutes',
      extra_unit: null,
    } as const;
    expect(isTimed(base)).toBe(true);
    expect(isTimed({ ...base, unit: 'pages', extra_unit: 'minutes' } as never)).toBe(true);
    expect(isTimed({ ...base, link_type: 'calendar' })).toBe(false);
    expect(isTimed({ ...base, status: 'archived' })).toBe(false);
    expect(isTimed({ ...base, unit: 'times' })).toBe(false);
  });
});
