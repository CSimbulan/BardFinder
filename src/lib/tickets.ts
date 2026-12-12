// Free tickets for pop-ups and house shows, and Door mode. Each person going gets a ticket: a
// secret code shown as a QR code. At the door the host scans it against the guest list saved on
// their phone, so it works with no signal; the scans are sent to the server when it's back.

/** What a ticket's QR code holds: "bft:" and the secret. */
export const TICKET_PREFIX = "bft:";
export const TICKET_CODE_LENGTH = 12;
const TICKET_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

/** A new ticket secret from `random` (crypto bytes on the server). */
export function makeTicketCode(randomBytes: Uint8Array): string {
  let code = "";
  for (let i = 0; i < TICKET_CODE_LENGTH; i++) {
    code += TICKET_ALPHABET[randomBytes[i]! % TICKET_ALPHABET.length]!;
  }
  return code;
}

export const ticketQrText = (code: string) => `${TICKET_PREFIX}${code}`;

/** The ticket secret in a scanned QR code, or null when it isn't a BardFinder ticket. */
export function ticketFromQr(text: string): string | null {
  const t = text.trim();
  if (!t.startsWith(TICKET_PREFIX)) return null;
  const code = t.slice(TICKET_PREFIX.length);
  return new RegExp(`^[${TICKET_ALPHABET}]{${TICKET_CODE_LENGTH}}$`).test(code) ? code : null;
}

/** One guest on the door's list. */
export type Guest = { code: string; name: string; usedAt: string | null };

export type DoorResult =
  | { kind: "welcome"; name: string }
  | { kind: "used"; name: string; at: string }
  | { kind: "unknown" }
  | { kind: "unreadable" };

/**
 * What the door says to a scan, and the list after it (the guest marked as in). `now` is an ISO
 * time.
 */
export function admit(
  guests: Guest[],
  scanned: string,
  now: string,
): { result: DoorResult; guests: Guest[] } {
  const code = ticketFromQr(scanned) ?? (scanned.length === TICKET_CODE_LENGTH ? scanned : null);
  if (!code) return { result: { kind: "unreadable" }, guests };
  const guest = guests.find((g) => g.code === code);
  if (!guest) return { result: { kind: "unknown" }, guests };
  if (guest.usedAt) return { result: { kind: "used", name: guest.name, at: guest.usedAt }, guests };
  return {
    result: { kind: "welcome", name: guest.name },
    guests: guests.map((g) => (g.code === code ? { ...g, usedAt: now } : g)),
  };
}

/** Guests whose name has `query` in it (any case), in, then not in, by name. */
export function findGuests(guests: Guest[], query: string): Guest[] {
  const q = query.trim().toLowerCase();
  return guests
    .filter((g) => !q || g.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** "In 12 of 40". */
export const doorCount = (guests: Guest[]) =>
  `In ${guests.filter((g) => g.usedAt).length} of ${guests.length}`;

/** Spots left at a show with a capacity, or null when it has none. */
export const spotsLeft = (capacity: number | null | undefined, going: number) =>
  capacity ? Math.max(0, capacity - going) : null;
