// Hosting pop-ups and house shows: the show's short link, and the trust ladder.
//
// New hosts have each show checked by an admin. After 3 good shows they're Trusted (private):
// their shows go live right away, up to 3 coming up at once. Approved Host is the public stamp,
// given by an admin once the numbers below are met. Trust drops on an upheld report, two late
// cancellations or mostly thumbs down; a serious upheld report takes the stamp away.

/**
 * Letters and digits that can't be mistaken for each other (no 0/o, 1/l/i) and, with no vowels,
 * can't spell words. 28 characters: 4 make about 600,000 codes; it grows to 5, then 6 if ever
 * needed.
 */
export const CODE_ALPHABET = "23456789bcdfghjkmnpqrstvwxyz";
export const CODE_MIN = 4;
export const CODE_MAX = 6;

/** A random show code `length` long, with at least one digit (so it never looks like a name). */
export function makeShowCode(length = CODE_MIN, random: () => number = Math.random): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < length; i++) {
      code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]!;
    }
    if (/\d/.test(code)) return code;
  }
}

/** Whether a path segment could be a show code (before looking it up). */
export const isShowCode = (text: string) =>
  new RegExp(`^[${CODE_ALPHABET}]{${CODE_MIN},${CODE_MAX}}$`).test(text) && /\d/.test(text);

/** Good shows to become Trusted. */
export const TRUSTED_GOOD_SHOWS = 3;
/** Shows a Trusted host can have coming up at once. */
export const TRUSTED_UPCOMING_MAX = 3;

/** A show counts as good with at least this many different people checked in. */
export const GOOD_SHOW_PEOPLE = 5;

/** What it takes to be offered the Approved Host stamp. */
export const APPROVED_HOST = {
  goodShows: 5,
  /** From the first good show to now. */
  months: 2,
  people: 75,
  /** Share of thumbs up, of all thumbs given. */
  thumbsUp: 0.9,
  /** No upheld report in this many months. */
  cleanMonths: 3,
} as const;

/** Late cancellations (within a day of the show) that drop trust. */
export const LATE_CANCELS_MAX = 2;

/** How long after a show people can give it a thumbs up or down. */
export const RATING_DAYS = 7;

export const REPORT_REASONS = [
  { value: "FAKE", label: "It's not a real show" },
  { value: "UNSAFE", label: "It felt unsafe" },
  { value: "WRONG_DETAILS", label: "Wrong place, time or price" },
  { value: "OTHER", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export type HostLevel = "NEW" | "TRUSTED" | "APPROVED";

/** One show the host ran, as the trust ladder sees it. */
export type HostedShow = {
  startsAt: Date;
  status: string;
  /** When it was cancelled, if it was (else null). */
  cancelledAt: Date | null;
  /** Different people checked in. */
  people: number;
  ups: number;
  downs: number;
  /** Upheld reports, and when the latest was upheld. */
  upheldReports: number;
  lastUpheldAt: Date | null;
};

export type HostRecord = {
  level: HostLevel;
  goodShows: number;
  people: number;
  ups: number;
  downs: number;
  lateCancels: number;
  /** Ready for an admin to give the Approved Host stamp. */
  readyForStamp: boolean;
};

const MONTH_MS = 30 * 24 * 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Whether a show the host ran counts towards trust. */
export function isGoodShow(show: HostedShow, now = new Date()): boolean {
  return (
    show.status === "ACTIVE" &&
    show.startsAt < now &&
    show.people >= GOOD_SHOW_PEOPLE &&
    show.upheldReports === 0 &&
    show.ups >= show.downs
  );
}

/** Where a host stands, from the shows they ran. */
export function hostRecord(
  shows: HostedShow[],
  approvedHostAt: Date | null,
  now = new Date(),
): HostRecord {
  const good = shows.filter((s) => isGoodShow(s, now));
  const people = good.reduce((n, s) => n + s.people, 0);
  const ups = shows.reduce((n, s) => n + s.ups, 0);
  const downs = shows.reduce((n, s) => n + s.downs, 0);
  const lateCancels = shows.filter(
    (s) => s.cancelledAt && s.startsAt.getTime() - s.cancelledAt.getTime() < DAY_MS,
  ).length;
  const lastUpheld = shows
    .map((s) => s.lastUpheldAt?.getTime() ?? 0)
    .reduce((a, b) => Math.max(a, b), 0);
  const cleanFor = APPROVED_HOST.cleanMonths * MONTH_MS;
  const recentlyReported = lastUpheld > 0 && now.getTime() - lastUpheld < cleanFor;
  const mostlyDown = ups + downs >= 5 && downs > ups;
  const trusted =
    good.length >= TRUSTED_GOOD_SHOWS &&
    !recentlyReported &&
    lateCancels < LATE_CANCELS_MAX &&
    !mostlyDown;
  const firstGood = good
    .map((s) => s.startsAt.getTime())
    .reduce((a, b) => Math.min(a, b), Infinity);
  const readyForStamp =
    trusted &&
    !approvedHostAt &&
    good.length >= APPROVED_HOST.goodShows &&
    now.getTime() - firstGood >= APPROVED_HOST.months * MONTH_MS &&
    people >= APPROVED_HOST.people &&
    ups + downs > 0 &&
    ups / (ups + downs) >= APPROVED_HOST.thumbsUp;
  return {
    level: approvedHostAt ? "APPROVED" : trusted ? "TRUSTED" : "NEW",
    goodShows: good.length,
    people,
    ups,
    downs,
    lateCancels,
    readyForStamp,
  };
}

/** The hosting trophies: earned from the host's record. */
export const HOSTING_TROPHIES = [
  {
    type: "first_hosted",
    title: "First Show Hosted",
    desc: "Host a show 5 people check in to",
    icon: "🎪",
    earned: (r: HostRecord) => r.goodShows >= 1,
  },
  {
    type: "crowd_pleaser",
    title: "Crowd Pleaser",
    desc: "100 people at your shows",
    icon: "🙌",
    earned: (r: HostRecord) => r.people >= 100,
  },
  {
    type: "approved_host",
    title: "Approved Host",
    desc: "Get the stamp",
    icon: "🎸",
    earned: (r: HostRecord) => r.level === "APPROVED",
  },
] as const;
