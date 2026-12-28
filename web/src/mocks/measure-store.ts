import { withReading } from '@/features/vision/measure-writes';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';

type Schemas = components['schemas'];

/** The measures of Today and the values recorded for the objectives of the mocked account. */
export let todayMeasures: Schemas['TodayMeasure'][] = [];
export let objectiveReadings: Schemas['ObjectiveReading'][] = [];

export function resetMockMeasures(): void {
  todayMeasures = structuredClone(example<Schemas['Today']>('getToday').measures);
  objectiveReadings = structuredClone(
    example<Schemas['ObjectiveReading'][]>('listObjectiveReadings'),
  );
}
resetMockMeasures();

/** Writes the value of a day, one per objective: a second one keeps the id of the first. */
export function saveMockReading(
  sent: Omit<Schemas['ObjectiveReadingPush'], 'updated_at'>,
): Schemas['ObjectiveReading'] {
  const at = new Date().toISOString();
  const same = objectiveReadings.find(
    (row) => row.objective === sent.objective && row.local_date === sent.local_date,
  );
  const reading = {
    ...sent,
    note: sent.note ?? null,
    id: same?.id ?? sent.id,
    created_at: same?.created_at ?? at,
    updated_at: at,
  };
  objectiveReadings = [...objectiveReadings.filter((row) => row !== same), reading];
  todayMeasures = withReading(todayMeasures, reading);
  return reading;
}

export function dropMockReading(id: unknown): Schemas['ObjectiveReading'] | undefined {
  const reading = objectiveReadings.find((row) => row.id === id);
  objectiveReadings = objectiveReadings.filter((row) => row !== reading);
  return reading;
}
