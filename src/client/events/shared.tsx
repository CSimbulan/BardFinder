"use client";

import type { ApolloCache } from "@apollo/client";
import { useMutation } from "@apollo/client/react";
import { useRef, useState, type TouchEvent } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { SET_RSVP } from "@/client/operations";
import type { EventFieldsFragment } from "@/gql/graphql";
import { isFree, priceLabel, showDate } from "@/lib/events";
import { torontoDay } from "@/lib/toronto-time";

// Pieces the event pages share: the RSVP toggle, pull to refresh, and the loading card.

export type ShowEvent = EventFieldsFragment;

const buzz = (ms: number) => {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(ms);
  }
};

/** Every list of shows the pages load; a change to a show can move it in or out of any. */
const EVENT_LISTS = [
  "upcomingEvents",
  "eventsToday",
  "eventsBetween",
  "artistEvents",
  "myCreatedEvents",
  "myRsvpEvents",
  "venue",
] as const;

/**
 * Forget cached lists of shows (all of them by default), so pages showing one load it again and
 * the rest do when next opened. Shows themselves stay cached.
 */
export function forgetEventLists(
  cache: ApolloCache,
  fields: readonly (typeof EVENT_LISTS)[number][] = EVENT_LISTS,
) {
  for (const fieldName of fields) cache.evict({ id: "ROOT_QUERY", fieldName });
  cache.gc();
}

/**
 * Toggles "I'm going" for a show, straight away on screen (the server answers after). My Events'
 * Going list reloads. `onError` gets the message to show.
 */
export function useRsvp(onError: (message: string) => void) {
  const [setRsvp] = useMutation(SET_RSVP);
  return (event: Pick<ShowEvent, "id" | "isGoing" | "goingCount">) => {
    buzz(10);
    const going = !event.isGoing;
    setRsvp({
      variables: { eventId: event.id, going },
      optimisticResponse: {
        setRsvp: {
          __typename: "Event",
          id: event.id,
          isGoing: going,
          goingCount: Math.max(0, event.goingCount + (going ? 1 : -1)),
        },
      },
      update: (cache) => forgetEventLists(cache, ["myRsvpEvents"]),
    }).catch((err: unknown) => onError(errorMessage(err)));
  };
}

/**
 * The old app's pull to refresh: drag the page down more than 80px from the top and let go.
 * Spread `handlers` on the page; show the indicator while `refreshing`.
 */
export function usePullToRefresh(refresh: () => Promise<unknown>) {
  const startY = useRef<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const handlers = {
    onTouchStart: (e: TouchEvent) => {
      startY.current = window.scrollY <= 0 ? (e.touches[0]?.clientY ?? null) : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      if (startY.current === null) return;
      const diff = (e.changedTouches[0]?.clientY ?? 0) - startY.current;
      startY.current = null;
      if (diff > 80 && !refreshing) {
        setRefreshing(true);
        buzz(10);
        refresh()
          .catch(() => undefined)
          .finally(() => setTimeout(() => setRefreshing(false), 600));
      }
    },
  };
  return { refreshing, handlers };
}

export function RefreshingIndicator() {
  return (
    <div className="ptr-indicator" role="status">
      <div
        style={{
          width: 16,
          height: 16,
          border: "2px solid rgba(156,198,230,0.3)",
          borderTop: "2px solid #9cc6e6",
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
        }}
      />
      REFRESHING...
    </div>
  );
}

/** The grey card shown while shows load (the old app's EventCardSkeleton). */
export function EventCardSkeleton() {
  const block = (width: string | number, height: number, radius = 8, marginBottom = 0) => (
    <div className="skeleton" style={{ width, height, borderRadius: radius, marginBottom }} />
  );
  return (
    <div
      aria-hidden
      style={{
        background: "rgba(251,244,227,0.85)",
        border: "2px solid #241c2b",
        borderRadius: "1.25rem",
        padding: "1rem",
        marginBottom: 10,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          {block("55%", 13, 8, 8)}
          {block("38%", 11, 8, 6)}
          {block("28%", 10)}
        </div>
        {block(44, 44, 999)}
      </div>
      {block("100%", 38, 999)}
    </div>
  );
}

/** Whether a show is on today's date in Toronto. */
export const isTonight = (event: Pick<ShowEvent, "startsAt">, today = torontoDay()) =>
  showDate(event.startsAt) === today;

/** The price the old app showed: "🆓" or "$20" (`free` replaces the emoji, e.g. "Free"). */
export function priceText(
  event: Pick<ShowEvent, "priceMinCents"> & { pwyc?: boolean | null },
  free = "🆓",
) {
  if (event.pwyc) return "Pay what you can";
  return isFree(event.priceMinCents) ? free : priceLabel(event.priceMinCents) || "TBA";
}

/** The light blue "FREE" pill that lists show in place of a free show's price. */
export function FreePill() {
  return (
    <span
      style={{
        flexShrink: 0,
        background: "#bfe0f5",
        color: "#241c2b",
        border: "2px solid #241c2b",
        borderRadius: 999,
        padding: "2px 9px",
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: "0.04em",
      }}
    >
      FREE
    </span>
  );
}

/** Green for free shows, gold for paid ones. */
export const priceColor = (event: Pick<ShowEvent, "priceMinCents">) =>
  isFree(event.priceMinCents) ? "#a6d9b9" : "#f2d184";

/** The show's main genre ("hip_hop"), or undefined. */
export const mainGenre = (event: Pick<ShowEvent, "genres">) => event.genres[0];

/** The artist page's address for a name. */
export const artistPath = (name: string) => `/artist/${encodeURIComponent(name)}`;

/** Whether a player's show has a band to name yet (its artist is its title until then). */
export const hasHeadliner = (show: { title: string; artistName: string }) =>
  show.artistName !== show.title;

/** Where a show's name links: its headliner's page, or the show itself before it has one. */
export const headlinerPath = (show: { id: string; title: string; artistName: string }) =>
  hasHeadliner(show) ? artistPath(show.artistName) : `/event/${show.id}`;

/** Where "Get Tickets" goes: the show's ticket link, else the venue's website. */
export const ticketLink = (event: Pick<ShowEvent, "ticketUrl" | "venue">) =>
  event.ticketUrl || event.venue.website || null;

/** The tickets button's words: imported shows say where the tickets are sold. */
export const ticketLabel = (event: Pick<ShowEvent, "ticketUrl" | "source">) =>
  event.source === "TICKETMASTER" && event.ticketUrl ? "Tickets on Ticketmaster" : "Get Tickets";
