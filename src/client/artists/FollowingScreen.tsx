"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Music } from "lucide-react";
import Link from "next/link";
import { errorMessage } from "@/client/apollo/errors";
import { useToast } from "@/client/components/Toast";
import { FOLLOWED_ARTISTS_QUERY, UNFOLLOW_ARTIST } from "@/client/operations";
import { genreLabel } from "@/lib/character";
import { showDay } from "@/lib/events";

// The bands the player follows (Follow + on a band's page): each with its next show, and
// Unfollow. A band an admin took down stays here, marked, until it's back or they unfollow.

const CARD_COLORS = ["#f5cdd9", "#cfe3f2", "#f2d184", "#d9cff2", "#a6d9b9"];

export function FollowingScreen() {
  const { data, loading } = useQuery(FOLLOWED_ARTISTS_QUERY);
  const [unfollow, { loading: busy }] = useMutation(UNFOLLOW_ARTIST, {
    refetchQueries: [FOLLOWED_ARTISTS_QUERY],
  });
  const { show, toast } = useToast();
  const bands = data?.followedArtists ?? [];

  const stop = async (id: string, name: string) => {
    try {
      await unfollow({ variables: { id } });
      show(`You unfollowed ${name}`, "green");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  return (
    <div style={{ padding: "0 1rem 6rem", maxWidth: 600, margin: "0 auto" }}>
      {toast}
      <header
        style={{
          height: 96,
          margin: "0 calc(50% - 50vw) 18px",
          background: "#d9cff2",
          borderBottom: "2.5px solid #241c2b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <h1 className="h-disp" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>
          Following
        </h1>
        <span style={{ marginTop: 6, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em" }}>
          {bands.length} {bands.length === 1 ? "BAND" : "BANDS"}
        </span>
      </header>

      {loading && !data && <p style={{ color: "#5d5163", fontWeight: 700 }}>Loading…</p>}

      {data && bands.length === 0 && (
        <div className="h-stk" style={{ padding: "28px 18px", textAlign: "center" }}>
          <Music size={30} strokeWidth={2.2} aria-hidden />
          <p style={{ fontWeight: 700, margin: "10px 0 4px" }}>No bands yet</p>
          <p style={{ color: "#5d5163", fontSize: 13, margin: "0 0 14px" }}>
            Tap Follow + on a band&apos;s page to hear when they play or host a show.
          </p>
          <Link href="/discover?focus=1" className="h-chip" style={{ background: "#f2d184" }}>
            Find bands
          </Link>
        </div>
      )}

      {bands.length > 0 && (
        <Link
          href="/discover?focus=1"
          className="h-chip"
          style={{ background: "#f2d184", marginBottom: 14 }}
        >
          Find more bands
        </Link>
      )}

      {bands.length > 0 && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
          {bands.map((band, i) => {
            const next = band.upcomingShows[0];
            return (
              <li
                key={band.id}
                className="h-stk"
                style={{
                  padding: "12px 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  background: band.hidden ? "#ece6dc" : CARD_COLORS[i % CARD_COLORS.length],
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  {band.hidden ? (
                    <span style={{ fontWeight: 700, fontSize: 16 }}>{band.name}</span>
                  ) : (
                    <Link
                      href={`/artists/${band.id}`}
                      style={{ fontWeight: 700, fontSize: 16, color: "#241c2b" }}
                    >
                      {band.name}
                    </Link>
                  )}
                  <div style={{ fontSize: 12, color: "#5d5163", marginTop: 3 }}>
                    {band.hidden ? (
                      "Taken down by an admin. You'll hear if they're back."
                    ) : next ? (
                      <Link href={`/event/${next.id}`} style={{ color: "#241c2b" }}>
                        Next: {next.venue.name} · {showDay(new Date(next.startsAt))}
                      </Link>
                    ) : (
                      <span style={{ textTransform: "capitalize" }}>
                        {genreLabel(band.genre)} · no shows coming up
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="h-chip"
                  disabled={busy}
                  onClick={() => stop(band.id, band.name)}
                  aria-label={`Unfollow ${band.name}`}
                  style={{ height: 32, background: "#fbf4e3", cursor: "pointer" }}
                >
                  Unfollow
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
