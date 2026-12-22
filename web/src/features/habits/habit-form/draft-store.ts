import type { HabitDraft } from '@/features/habits/habit-form/habit-draft';
import { db } from '@/shared/offline/db';

const KEY = 'habit-form:draft';

/** The open form as it was left: the answers and the step it was on (flow 06, decision 5). */
export interface StoredDraft {
  draft: HabitDraft;
  step: number;
}

/** Kept only on this device, never synced; `wipeLocalData` clears it on sign-out. */
export async function loadDraft(): Promise<StoredDraft | undefined> {
  return (await db.ui_state.get(KEY))?.value as StoredDraft | undefined;
}

export async function saveDraft(value: StoredDraft): Promise<void> {
  await db.ui_state.put({ key: KEY, value });
}

export async function clearDraft(): Promise<void> {
  await db.ui_state.delete(KEY);
}
