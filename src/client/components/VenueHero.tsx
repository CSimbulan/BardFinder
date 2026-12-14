"use client";

// The top of a venue's page in the H style (HVenue): the venue as a little storefront under the
// sky, with its record sign floating over the roof (dancing bars while a show is on), then a
// ticket card for tonight's (or the next) show, the check-in quest, and Take me there / Going.
import { ChevronLeft, Navigation } from "lucide-react";
import { CHECKIN_XP } from "@/lib/progress";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useToast } from "@/client/components/Toast";
import { priceText, useRsvp } from "@/client/events/shared";
import { FriendAvatar } from "@/client/friends/shared";
import { genreLabel } from "@/lib/character";
import { fitLabel } from "@/lib/labels";
import { showTime } from "@/lib/events";
import { typeLabel } from "@/lib/venues";

const INK = "#241c2b";
const FRONTS: [string, string][] = [
  ["#eea6bd", "#c98097"],
  ["#b9a6e3", "#9583c4"],
  ["#9cc6e6", "#73a0c4"],
  ["#f2d184", "#cfae60"],
  ["#efb187", "#cf9d7a"],
];

type HeroEvent = {
  id: string;
  artistName: string;
  title: string;
  startsAt: string;
  doorsAt?: string | null;
  genres: string[];
  priceMinCents: number | null;
  isGoing: boolean;
  goingCount: number;
  friendsGoing: {
    id: string;
    playerName: string;
    favoriteGenres: string[];
    character?: { outfit: string } | null;
  }[];
};

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** The storefront drawing with the venue's name on its sign. */
function Storefront({ name, color }: { name: string; color: [string, string] }) {
  const sign = fitLabel(name.toUpperCase(), 17);
  const signLength = Array.from(sign).length;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 390 230"
      width="390"
      height="230"
      style={{ position: "absolute", left: "50%", marginLeft: -195, top: 70 }}
    >
      <defs>
        <pattern id="bf-awning" width="20" height="14" patternUnits="userSpaceOnUse">
          <rect width="10" height="14" fill="#c8714f" />
          <rect x="10" width="10" height="14" fill="#fbf4e3" />
        </pattern>
      </defs>
      <rect
        x="96"
        y="40"
        width="198"
        height="190"
        rx="6"
        fill={color[0]}
        stroke={INK}
        strokeWidth="3"
      />
      <rect
        x="86"
        y="30"
        width="218"
        height="22"
        rx="6"
        fill={color[1]}
        stroke={INK}
        strokeWidth="3"
      />
      <rect
        x="118"
        y="66"
        width="154"
        height="34"
        rx="4"
        fill="#fbf4e3"
        stroke={INK}
        strokeWidth="2.5"
      />
      <text
        x="195"
        y="89"
        textAnchor="middle"
        fontFamily="'Space Mono', monospace"
        fontWeight="700"
        fontSize={signLength > 14 ? 12 : signLength > 10 ? 13 : 16}
        fill={INK}
      >
        {sign}
      </text>
      <rect
        x="100"
        y="120"
        width="190"
        height="16"
        fill="url(#bf-awning)"
        stroke={INK}
        strokeWidth="2.5"
      />
      <rect
        x="114"
        y="160"
        width="44"
        height="40"
        rx="3"
        fill="#f6e7b8"
        stroke={INK}
        strokeWidth="2.5"
      />
      <rect
        x="232"
        y="160"
        width="44"
        height="40"
        rx="3"
        fill="#f6e7b8"
        stroke={INK}
        strokeWidth="2.5"
      />
      <path
        d="M122 186 l8 -10 l8 10 l8 -10 M240 186 l8 -10 l8 10 l8 -10"
        fill="none"
        stroke="#c8714f"
        strokeWidth="2.2"
      />
      <rect x="176" y="156" width="38" height="74" rx="3" fill={INK} />
    </svg>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="h-chip" style={{ textTransform: "capitalize" }}>
      {children}
    </span>
  );
}

export function VenueHero({
  venue,
  event,
  playing,
  checkInButton,
  directions,
}: {
  venue: {
    id: string;
    name: string;
    venueType: string;
    address?: string | null;
    points: number;
    myCheckIns: number;
  };
  /** Tonight's show here, or the next one. */
  event: HeroEvent | null;
  /** A show is on here right now. */
  playing: boolean;
  /** The check-in button (only while a show is on). */
  checkInButton: ReactNode;
  directions: string;
}) {
  const router = useRouter();
  const { show, toast } = useToast();
  const toggleGoing = useRsvp((message) => show(message, "red"));
  const color = FRONTS[hash(venue.id) % FRONTS.length]!;
  const startsToday =
    event && new Date(event.startsAt).toDateString() === new Date().toDateString();
  const friends = event?.friendsGoing ?? [];

  return (
    <div style={{ position: "relative", paddingTop: 272 }}>
      {toast}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 300,
          background: "#a9c8e2",
          borderBottom: `3px solid ${INK}`,
          overflow: "hidden",
        }}
      >
        <Storefront name={venue.name} color={color} />
        {event && startsToday && (
          <div
            className={playing ? "bf-bob" : undefined}
            style={{
              position: "absolute",
              left: "calc(50% + 60px)",
              top: 52,
              width: 62,
              height: 62,
              borderRadius: "50%",
              background: "#fbf4e3",
              border: `2.5px solid ${INK}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                background: color[0],
                border: `2px solid ${INK}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {playing ? (
                <span className="eq" style={{ height: 16 }}>
                  <i style={{ width: 3 }} />
                  <i style={{ width: 3 }} />
                  <i style={{ width: 3 }} />
                  <i style={{ width: 3 }} />
                </span>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={INK}
                  strokeWidth="3"
                  strokeLinecap="round"
                >
                  <circle cx="12" cy="12" r="8" />
                  <path d="M12 8v4l3 2" />
                </svg>
              )}
            </span>
          </div>
        )}
      </div>
      <button
        type="button"
        aria-label="Back"
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
        className="h-stk"
        style={{
          position: "absolute",
          left: 14,
          top: 20,
          width: 52,
          height: 52,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          color: INK,
        }}
      >
        <ChevronLeft size={24} strokeWidth={2.6} aria-hidden />
      </button>

      <div
        style={{
          position: "relative",
          padding: "0 16px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {/* The ticket */}
        <section
          className="h-stk"
          style={{ padding: "16px 16px 14px", display: "flex", flexDirection: "column", gap: 10 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                padding: "3px 8px",
                background: INK,
                color: "#f2d184",
                borderRadius: 3,
              }}
            >
              {playing
                ? "PLAYING NOW"
                : event && startsToday
                  ? `TONIGHT · ${showTime(event.startsAt)}`
                  : event
                    ? `NEXT · ${new Date(event.startsAt).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }).toUpperCase()}`
                    : typeLabel(venue.venueType).toUpperCase()}
            </span>
          </div>
          {/* The page's heading is the venue; the show's act is the big line when there is one. */}
          {event ? (
            <>
              <p style={{ margin: 0, fontSize: 26, lineHeight: 1.1, fontWeight: 700 }}>
                {event.artistName || event.title}
              </p>
              <h1 style={{ margin: 0, fontSize: 14, fontWeight: 400, color: "#5d5163" }}>
                {venue.name}
                {venue.address ? ` · ${venue.address}` : ""}
              </h1>
            </>
          ) : (
            <>
              <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.1, fontWeight: 700 }}>
                {venue.name}
              </h1>
              {venue.address && (
                <p style={{ margin: 0, fontSize: 14, color: "#5d5163" }}>{venue.address}</p>
              )}
            </>
          )}
          {event && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {event.genres.slice(0, 2).map((g) => (
                <Chip key={g}>{genreLabel(g)}</Chip>
              ))}
              {event.doorsAt && <Chip>Doors {showTime(event.doorsAt)}</Chip>}
              <Chip>{priceText(event, "Free")}</Chip>
            </div>
          )}
          {friends.length > 0 && (
            <>
              <div
                aria-hidden="true"
                style={{ height: 0, borderTop: `2.5px dashed ${INK}`, margin: "2px -16px" }}
              />
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ display: "flex" }}>
                  {friends.slice(0, 3).map((f, i) => (
                    <span key={f.id} style={{ marginLeft: i ? -10 : 0 }}>
                      <FriendAvatar player={f} size={34} />
                    </span>
                  ))}
                </span>
                <span style={{ fontSize: 14 }}>
                  <b>
                    {friends
                      .slice(0, 2)
                      .map((f) => f.playerName)
                      .join(", ")}
                  </b>
                  {friends.length > 2 ? ` + ${friends.length - 2}` : ""} from your friends{" "}
                  {friends.length === 1 ? "is" : "are"} going
                </span>
              </div>
            </>
          )}
        </section>

        {/* The check-in quest */}
        {event && startsToday && (
          <section className="h-stk" style={{ padding: "12px 14px", background: "#f2d184" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span className="h-lbl" style={{ color: INK }}>
                Gig quest
              </span>
              <span style={{ fontSize: 13, fontWeight: 700 }}>
                +{CHECKIN_XP} XP · +{venue.points} pts
              </span>
            </div>
            <ol
              style={{ margin: "8px 0 0", padding: 0, listStyle: "none", display: "flex", gap: 6 }}
            >
              {["Get there", "Scan in", "Enjoy"].map((step, i) => {
                // The step you are on is filled in: get there first, then scan in once it starts.
                const done = i === (playing ? 1 : 0);
                return (
                  <li
                    key={step}
                    style={{
                      flex: 1,
                      padding: "8px 0",
                      textAlign: "center",
                      fontSize: 13,
                      fontWeight: 700,
                      borderRadius: 6,
                      background: done ? INK : "#fbf4e3",
                      color: done ? "#fbf4e3" : INK,
                      border: done ? `2px solid ${INK}` : `2px dashed ${INK}`,
                    }}
                  >
                    {i + 1} · {step}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {checkInButton}

        <div style={{ display: "flex", gap: 10 }}>
          <a
            href={directions}
            target="_blank"
            rel="noreferrer"
            className="h-btn"
            style={{ flex: 1 }}
          >
            <Navigation size={20} strokeWidth={2.4} aria-hidden />
            Take me there
          </a>
          {event && (
            <button
              type="button"
              className={event.isGoing ? "h-btn h-btn--lilac" : "h-btn h-btn--cream"}
              aria-pressed={event.isGoing}
              onClick={() => toggleGoing(event)}
            >
              Going
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
