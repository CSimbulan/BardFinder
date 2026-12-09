// What a venue's printed QR code says. The secret token means a code can't be made up from the
// venue's id: only the printed code works. Shared by the QR page (server) and the scanner (client).

const PREFIX = "bardfinder:checkin:";

export function checkInCode(venueId: string, token: string): string {
  return `${PREFIX}${venueId}:${token}`;
}

/** The venue id and token in a scanned code, or null when it isn't a BardFinder check-in code. */
export function parseCheckInCode(text: string): { venueId: string; token: string } | null {
  if (!text.startsWith(PREFIX)) return null;
  const rest = text.slice(PREFIX.length);
  const split = rest.lastIndexOf(":");
  if (split <= 0) return null;
  const venueId = rest.slice(0, split);
  const token = rest.slice(split + 1);
  if (!/^[A-Za-z0-9-]+$/.test(venueId) || !/^[a-f0-9]{32}$/.test(token)) return null;
  return { venueId, token };
}
