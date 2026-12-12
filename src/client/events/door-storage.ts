import type { Guest } from "@/lib/tickets";

// Door mode keeps the guest list and the tickets it let in on the host's phone, so the door works
// with no signal. Admits wait in a queue until they're sent.

const listKey = (eventId: string) => `bardfinder:door:${eventId}`;
const queueKey = (eventId: string) => `bardfinder:door-queue:${eventId}`;

export type SavedList = { guests: Guest[]; savedAt: string };
export type QueuedAdmit = { code: string; at: string };

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Full or private mode: the door still works while the page stays open.
  }
}

/** Saves the server's list, keeping anyone this phone let in that the server hasn't heard of yet. */
export function saveGuestList(
  eventId: string,
  guests: { code: string; name: string; usedAt?: string | null }[],
) {
  const queued = loadQueue(eventId);
  const merged: Guest[] = guests.map((g) => ({
    code: g.code,
    name: g.name,
    usedAt: g.usedAt ?? queued.find((q) => q.code === g.code)?.at ?? null,
  }));
  write(listKey(eventId), { guests: merged, savedAt: new Date().toISOString() });
  return merged;
}

export const loadGuestList = (eventId: string) => read<SavedList>(listKey(eventId));

export const loadQueue = (eventId: string) => read<QueuedAdmit[]>(queueKey(eventId)) ?? [];

export function queueAdmit(eventId: string, admit: QueuedAdmit) {
  write(queueKey(eventId), [...loadQueue(eventId), admit]);
}

export function clearQueue(eventId: string, sent: QueuedAdmit[]) {
  const left = loadQueue(eventId).filter((q) => !sent.some((s) => s.code === q.code));
  write(queueKey(eventId), left);
}

/** Saves the door's own list as it changes (after a scan). */
export function saveDoorGuests(eventId: string, guests: Guest[]) {
  write(listKey(eventId), {
    guests,
    savedAt: loadGuestList(eventId)?.savedAt ?? new Date().toISOString(),
  });
}
