import Dexie, { type EntityTable } from 'dexie';
import type { components } from '@/shared/api/schema.gen';

type S = components['schemas'];

/** Server rows kept locally carry the change sequence of their last pull. */
export type Local<T> = T & { change_seq?: number };

export type SyncEntity = S['SyncEntity'];

/** A goal or sub-goal as `/sync/pull` sends it: flat, its metrics pulled apart. */
export type GoalRow = Omit<S['Goal'], 'metrics' | 'habits' | 'subgoals'> & {
  category: string | null;
  subgoal_of: string | null;
  sort_order: number;
};

export interface OutboxEntry {
  seq?: number;
  entity: SyncEntity;
  op: 'upsert' | 'delete';
  /** Client id (UUID v4) of the row; one pending entry per row. */
  id: string;
  data: Record<string, unknown>;
  updated_at: string;
  attempts: number;
  status: 'pending' | 'error';
  created_at: string;
  /**
   * The row as it was before its first pending change, `null` when the device did not have it. Kept
   * for tasks and routine items, whose refused tick is undone (flows 22 and 23).
   */
  before?: Record<string, unknown> | null;
  /** The row was created on this device and the server has not acknowledged it yet. */
  created: boolean;
}

export interface SyncRejection {
  seq?: number;
  entity: SyncEntity;
  id: string;
  status: 'conflict' | 'rejected';
  code: string | null;
  local: Record<string, unknown>;
  server: Record<string, unknown> | null;
  created_at: string;
}

export interface KeyValue {
  key: string;
  value: unknown;
}

/**
 * IndexedDB of the signed-in user (offline sync protocol, R13). Tables mirror
 * the entities of `GET /sync/pull`, plus the outbox, the sync state, the
 * rejected changes and the persisted query cache. Wiped on logout and on an
 * account switch.
 */
export class KairoDb extends Dexie {
  subcategories!: EntityTable<Local<S['Subcategory']>, 'id'>;
  labels!: EntityTable<Local<S['Label']>, 'id'>;
  habit_horizons!: EntityTable<Local<S['HabitHorizon']>, 'id'>;
  habits!: EntityTable<Local<S['Habit']>, 'id'>;
  goals!: EntityTable<Local<GoalRow>, 'id'>;
  goal_metrics!: EntityTable<Local<S['GoalMetric']>, 'id'>;
  metric_readings!: EntityTable<Local<S['MetricReading']>, 'id'>;
  visions!: EntityTable<Local<S['VisionSync']>, 'id'>;
  objectives!: EntityTable<Local<S['ObjectiveSync']>, 'id'>;
  checkpoints!: EntityTable<Local<S['CheckpointSync']>, 'id'>;
  task_stages!: EntityTable<Local<S['TaskStage']>, 'id'>;
  tasks!: EntityTable<Local<S['Task']>, 'id'>;
  routines!: EntityTable<Local<S['RoutineSync']>, 'id'>;
  routine_marks!: EntityTable<Local<S['RoutineMark']>, 'id'>;
  savings_plans!: EntityTable<Local<S['SavingsPlanSync']>, 'id'>;
  savings_movements!: EntityTable<Local<S['SavingsMovement']>, 'id'>;
  objective_readings!: EntityTable<Local<S['ObjectiveReading']>, 'id'>;
  objective_reviews!: EntityTable<Local<S['ObjectiveReview']>, 'id'>;
  reminders!: EntityTable<Local<S['Reminder']>, 'id'>;
  habit_logs!: EntityTable<Local<S['HabitLog']>, 'id'>;
  focus_sessions!: EntityTable<Local<S['FocusSession']>, 'id'>;
  stopwatch_runs!: EntityTable<Local<S['StopwatchRun']>, 'id'>;
  focus_presets!: EntityTable<Local<S['FocusPreset']>, 'id'>;
  backlog_stages!: EntityTable<Local<S['BacklogStage']>, 'id'>;
  backlog_items!: EntityTable<Local<S['BacklogItem']>, 'id'>;
  session_plan_items!: EntityTable<Local<S['SessionPlanItem']>, 'id'>;
  period_results!: EntityTable<Local<S['PeriodResult']>, 'id'>;
  milestones!: EntityTable<Local<S['Milestone']>, 'id'>;
  notifications!: EntityTable<Local<S['Notification']>, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  sync_rejections!: EntityTable<SyncRejection, 'seq'>;
  sync_state!: EntityTable<KeyValue, 'key'>;
  query_cache!: EntityTable<KeyValue, 'key'>;
  ui_state!: EntityTable<KeyValue, 'key'>;

  constructor(name = 'kairo') {
    super(name);
    this.version(1).stores({
      categories: 'id, sort_order',
      habits: 'id, status, category, sort_order',
      reminders: 'id, habit',
      habit_logs: 'id, habit, local_date, [habit+local_date]',
      focus_sessions: 'id, habit, started_at, status',
      focus_presets: 'id',
      period_results: 'id, habit, [habit+period_start]',
      milestones: 'id, habit, seen_at',
      notifications: 'id, read_at, created_at',
      outbox: '++seq, &[entity+id], status',
      sync_rejections: '++seq, entity, created_at',
      sync_state: 'key',
      query_cache: 'key',
      ui_state: 'key',
    });
    // Habit rules redesign (ADR 0020): categories became the fixed tree and
    // every old habit was deleted on the server, so the device starts over
    // with a full pull. Only the UI preferences survive.
    this.version(2)
      .stores({
        categories: null,
        subcategories: 'id, category',
        labels: 'id',
        habit_horizons: 'id',
        habits: 'id, status, subcategory, sort_order',
      })
      .upgrade(async (tx) => {
        await Promise.all(
          tx.db.tables.filter((table) => table.name !== 'ui_state').map((table) => table.clear()),
        );
      });
    // Stopwatch (flow 09): a new pulled table; no run existed before it.
    this.version(3).stores({ stopwatch_runs: 'id, habit, status' });
    // Goals (flow 13): two new pulled tables; no goal existed before them.
    this.version(4).stores({
      goals: 'id, horizon, period_start, subgoal_of',
      goal_metrics: 'id, goal',
    });
    // Goal readings (flow 14): a new pulled table; the next pull fills it.
    this.version(5).stores({ metric_readings: 'id, metric, local_date' });
    this.version(6).stores({ backlog_stages: 'id, habit', backlog_items: 'id, habit, stage' });
    this.version(7).stores({ session_plan_items: 'id, session, item' });
    // The vision (flow 21): three new pulled tables; the next pull fills them.
    this.version(8).stores({
      visions: 'id, year',
      objectives: 'id, vision, area',
      checkpoints: 'id, objective, period_start',
    });
    // The tasks of a checkpoint or a goal (flow 22): two new pulled tables.
    this.version(9).stores({
      task_stages: 'id, checkpoint, goal',
      tasks: 'id, checkpoint, goal',
    });
    // The weekly routine (flow 23): its versions and the marks of its items.
    this.version(10).stores({
      routines: 'id, checkpoint, goal',
      routine_marks: 'id, [item+local_date], local_date',
    });
    // The savings plans of an objective and their movements (flow 24).
    this.version(11).stores({
      savings_plans: 'id, objective',
      savings_movements: 'id, plan, local_date',
    });
    // What the quarterly reviews decided (flow 25).
    this.version(12).stores({ objective_reviews: 'id, objective, period_start' });
    // The values recorded in Today for an objective (flow 27): written here, never pulled.
    this.version(13).stores({ objective_readings: 'id, objective, local_date' });
  }
}

export const db = new KairoDb();

/** Removes every local table of the user (logout, account switch, account deletion). */
export async function wipeLocalData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
}
