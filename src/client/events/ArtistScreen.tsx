"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { ArtistHeader, ArtistShows, cardStyle } from "@/client/artists/parts";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { ARTIST_EVENTS_QUERY, ARTIST_PROFILES_NAMED_QUERY } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { showDate } from "@/lib/events";
import { torontoDay } from "@/lib/toronto-time";
import { EventCardSkeleton, mainGenre, useRsvp } from "./shared";

// The artist page, ported from the old app: an artist's links and their shows, upcoming and past,
// found by the name typed on each show. Artist profiles with the same name are linked from here.

export function ArtistScreen({ name }: { name: string }) {
  const { data, loading } = useQuery(ARTIST_EVENTS_QUERY, { variables: { name } });
  const { show, toast } = useToast();
  const toggleRsvp = useRsvp((message) => show(message, "red"));

  const events = data?.artistEvents ?? [];
  const today = torontoDay();
  const upcoming = events.filter((e) => showDate(e.startsAt) >= today);
  const past = events.filter((e) => showDate(e.startsAt) < today).reverse();
  // The artist's name as their shows spell it, and the first show that has links.
  const artistName = events[0]?.artistName ?? name;
  const genre = events.map(mainGenre).find(Boolean);
  const links = events.find((e) =>
    Object.values(e.links).some((v) => typeof v === "string" && v.startsWith("http")),
  )?.links;

  return (
    <>
      <PageHeader title="🎤 Artist" />
      <div style={{ padding: "1rem 1rem 6rem", maxWidth: 600, margin: "0 auto" }}>
        {toast}

        <ArtistHeader artistName={artistName} genre={genre} links={links}>
          <SameName name={artistName} />
        </ArtistHeader>

        {loading && <EventCardSkeleton />}

        <ArtistShows upcoming={upcoming} past={past} today={today} toggleRsvp={toggleRsvp} />

        {!loading && events.length === 0 && (
          <div style={{ ...cardStyle, textAlign: "center", padding: "2rem" }}>
            <p style={{ color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>
              No shows listed for this artist yet
            </p>
          </div>
        )}
      </div>
    </>
  );
}

/** Artist profiles with this name (names aren't reserved, so there can be several). */
function SameName({ name }: { name: string }) {
  const { data } = useQuery(ARTIST_PROFILES_NAMED_QUERY, { variables: { name } });
  const profiles = data?.artistProfilesNamed ?? [];
  if (profiles.length === 0) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <p
        style={{
          color: "rgba(255,255,255,0.5)",
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.1em",
          margin: "0 0 6px",
        }}
      >
        {profiles.length === 1 ? "ARTIST PROFILE" : "ARTIST PROFILES WITH THIS NAME"}
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {profiles.map((p) => (
          <Link
            key={p.id}
            href={`/artists/${p.id}`}
            style={{ color: "#22d3ee", fontWeight: 700, fontSize: "13px", textDecoration: "none" }}
          >
            🎸 {p.name} · <span style={{ textTransform: "capitalize" }}>{genreLabel(p.genre)}</span>{" "}
            →
          </Link>
        ))}
      </div>
    </div>
  );
}
