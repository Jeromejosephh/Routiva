import type { Workout } from "@/lib/workout";

const SAVE_DELAY = 800;
const RETRY_DELAY = 8000;

//conflict: this copy can never be saved, so the person has to load the stored one
export type SaveResult = { error?: string; retry?: boolean; conflict?: boolean };
export type SaveStatus = {
  state: "idle" | "saving" | "saved" | "error";
  message?: string;
  conflictId?: string;
};
type Drafts = {
  read: () => Workout[];
  put: (workout: Workout) => void;
  drop: (id: string) => void;
};

//saves in the background, one request at a time so an older save can't land last
export function createSaver(
  send: (workout: Workout) => Promise<SaveResult>,
  drafts: Drafts
) {
  const pending = new Map<string, Workout>();
  const listeners = new Set<() => void>();
  let status: SaveStatus = { state: "idle" };
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function setStatus(next: SaveStatus) {
    status = next;
    listeners.forEach((listener) => listener());
  }

  async function flush() {
    clearTimeout(timer);
    if (running || pending.size === 0) return;
    running = sendPending();
    await running;
  }

  async function sendPending() {
    setStatus({ state: "saving" });

    const batch = [...pending];
    let failure: SaveStatus | null = null;
    let retry = false;
    for (const [id, workout] of batch) {
      const result = await send(workout).catch(
        (): SaveResult => ({
          error: "No connection. Your workout is safe on this device.",
          retry: true,
        })
      );
      if (result.error) {
        failure = {
          state: "error",
          message: result.error,
          conflictId: result.conflict ? id : undefined,
        };
        retry ||= result.retry ?? false;
      } else if (pending.get(id) === workout) {
        pending.delete(id);
        drafts.drop(id);
      }
    }

    running = null;
    const sent = new Map(batch);
    const changed = [...pending].some(([id, workout]) => sent.get(id) !== workout);
    setStatus(failure ?? { state: changed ? "saving" : "saved" });
    if (changed || retry) {
      timer = setTimeout(flush, failure && retry ? RETRY_DELAY : 0);
    }
  }

  return {
    flush,
    save(workout: Workout) {
      pending.set(workout.id, workout);
      drafts.put(workout);
      clearTimeout(timer);
      timer = setTimeout(flush, SAVE_DELAY);
    },
    //for a workout about to be deleted: a late save would bring it back
    async discard(id: string) {
      pending.delete(id);
      drafts.drop(id);
      await running;
    },
    //picks up anything an earlier visit couldn't save
    start() {
      for (const draft of drafts.read()) {
        if (!pending.has(draft.id)) pending.set(draft.id, draft);
      }
      void flush();
    },
    getStatus: () => status,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
