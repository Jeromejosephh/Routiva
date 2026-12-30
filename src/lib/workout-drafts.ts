import { workoutSchema, type Workout } from "@/lib/workout";

//someone trying the app without an account
export const GUEST = "guest";

//unsaved workouts are kept on the device, so a dropped signal or closed tab loses nothing
const keyFor = (userId: string) => `workoutDrafts:${userId}`;

export function readDrafts(userId: string): Workout[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((item) => {
      const parsed = workoutSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

function write(userId: string, drafts: Workout[]) {
  try {
    if (drafts.length) localStorage.setItem(keyFor(userId), JSON.stringify(drafts));
    else localStorage.removeItem(keyFor(userId));
  } catch {
    //storage is full or blocked: saving online still works
  }
}

export function putDraft(userId: string, workout: Workout) {
  write(userId, [...readDrafts(userId).filter((d) => d.id !== workout.id), workout]);
}

export function dropDraft(userId: string, id: string) {
  write(userId, readDrafts(userId).filter((d) => d.id !== id));
}

//hands what someone logged before signing up to their account
export function claimGuestDrafts(userId: string): Workout[] {
  const drafts = readDrafts(GUEST).filter((draft) => draft.lines.length > 0);
  for (const draft of drafts) putDraft(userId, draft);
  write(GUEST, []);
  return drafts;
}
