import type { HabitDraft } from '@/features/habits/habit-form/habit-draft';
import { db } from '@/shared/offline/db';

/** The key of the draft of `/habits/new`; step 11 of the onboarding keeps its own. */
export const HABIT_FORM_DRAFT = 'habit-form:draft';

/** The open form as it was left: the answers and the step it was on (flow 06, decision 5). */
export interface StoredDraft {
  draft: HabitDraft;
  step: number;
}

/** Kept only on this device, never synced; `wipeLocalData` clears it on sign-out. */
export async function loadDraft(key = HABIT_FORM_DRAFT): Promise<StoredDraft | undefined> {
  return (await db.ui_state.get(key))?.value as StoredDraft | undefined;
}

export async function saveDraft(value: StoredDraft, key = HABIT_FORM_DRAFT): Promise<void> {
  await db.ui_state.put({ key, value });
}

export async function clearDraft(key = HABIT_FORM_DRAFT): Promise<void> {
  await db.ui_state.delete(key);
}
