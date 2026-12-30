import { useLiveQuery } from 'dexie-react-hooks';
import { pendingReadings } from '@/features/vision/measure-writes';
import { useObjective, useObjectiveReadings } from '@/features/vision/use-vision';
import { useOnline } from '@/shared/hooks/use-online';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

interface DatedReading {
  local_date: LocalDate;
}

/** The values of an objective, newest day first, with those of the device in place of the same day. */
export function mergeReadings<T extends DatedReading>(saved: readonly T[], own: readonly T[]): T[] {
  const byDay = new Map([...saved, ...own].map((reading) => [reading.local_date, reading]));
  return [...byDay.values()].sort((a, b) => b.local_date.localeCompare(a.local_date));
}

/**
 * What the detail of a measure of Today reads: the deadline of its objective and its values. The
 * API never sends the values back in a sync, so without its answer the device only knows the ones
 * entered on it, which `partial` says.
 */
export function useMeasureDetail(id: string, today: LocalDate) {
  const online = useOnline();
  const objective = useObjective(id, today, online);
  const readings = useObjectiveReadings(id, online);
  const local = useLiveQuery(
    async () => ({
      objective: await db.objectives.get(id),
      readings: await db.objective_readings.where('objective').equals(id).toArray(),
      pending: (await pendingReadings()).filter((reading) => reading.objective === id),
    }),
    [id],
  );
  const deadline = objective.data?.deadline ?? local?.objective?.deadline;
  return {
    deadline: {
      data: deadline,
      loading: deadline === undefined && (local === undefined || (online && !objective.error)),
      error: deadline === undefined ? objective.error : null,
      refetch: () => void objective.refetch(),
    },
    history: {
      data: mergeReadings(
        readings.data ?? local?.readings ?? [],
        readings.data ? (local?.pending ?? []) : [],
      ),
      partial: readings.data === undefined,
      loading: local === undefined || (online && !readings.data && !readings.error),
      error: readings.data ? null : readings.error,
      refetch: () => void readings.refetch(),
    },
  };
}
