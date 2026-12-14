"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { EVENT_QUERY } from "@/client/operations";
import { showLongDay, showTime } from "@/lib/events";
import { showBands } from "@/lib/one-offs";
import { EditBandsDialog } from "./BandsEditor";
import { priceText } from "./shared";

// A plain, printable poster for a show: what, when, where, price, and the show link as a big QR
// code, and every band playing that night. Text only, black on white, so it prints well anywhere
// and costs nothing to make. House shows never print the address. Whoever runs a one-off can fix
// the band list right here (Edit Bands) and print again.

export function PosterScreen({ id }: { id: string }) {
  const { data, loading } = useQuery(EVENT_QUERY, { variables: { id } });
  const [qr, setQr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const event = data?.event;
  const host = typeof window === "undefined" ? "" : window.location.host;
  const link = event
    ? event.showCode
      ? `${host}/${event.showCode}`
      : `${host}/event/${event.id}`
    : "";

  useEffect(() => {
    if (!link) return;
    let live = true;
    void QRCode.toDataURL(`https://${link}`, { margin: 1, width: 360 }).then((url) => {
      if (live) setQr(url);
    });
    return () => {
      live = false;
    };
  }, [link]);

  if (loading) return <p style={{ padding: "2rem" }}>Loading…</p>;
  if (!event) return <p style={{ padding: "2rem" }}>Show not found.</p>;

  const houseShow = event.venue.venueType === "house_show";
  const where = houseShow
    ? "A house show · address on the app once you're going"
    : event.venue.name;
  const ink = { color: "#000", margin: 0 } as const;
  // The app's lineup in running order, then the bands the host typed; the show's name if neither.
  const bands = showBands(
    event.lineup.map((slot) => slot.artist.name),
    event.bands,
  ).filter((name) => name !== event.title);
  const fallback = bands.length === 0 && event.artistName !== event.title ? event.artistName : null;
  const canEditBands = event.canEdit && !!event.oneOff;

  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
      <style>{`@media print { .poster-tools { display: none !important; } @page { margin: 12mm; } }`}</style>
      <div
        className="poster-tools"
        style={{ display: "flex", gap: 8, padding: "12px 16px", justifyContent: "space-between" }}
      >
        <Link href={`/event/${event.id}`} style={{ color: "#2f6584", fontSize: "14px" }}>
          ← Back to the show
        </Link>
        <div style={{ display: "flex", gap: 8 }}>
          {canEditBands && (
            <button
              type="button"
              className="bf-button bf-button-outlined"
              onClick={() => setEditing(true)}
            >
              Edit Bands
            </button>
          )}
          <button
            type="button"
            className="bf-button bf-button-primary"
            onClick={() => window.print()}
          >
            🖨️ Print
          </button>
        </div>
      </div>
      {canEditBands && (
        <EditBandsDialog
          open={editing}
          eventId={event.id}
          bands={event.bands}
          onClose={() => setEditing(false)}
        />
      )}
      <article
        style={{
          maxWidth: 640,
          margin: "0 auto",
          padding: "2rem 1.5rem 3rem",
          textAlign: "center",
          fontFamily: "'Space Mono', monospace",
        }}
      >
        <p style={{ ...ink, fontSize: "1rem", letterSpacing: "0.2em" }}>LIVE MUSIC</p>
        <h1 style={{ ...ink, fontSize: "3rem", lineHeight: 1.05, margin: "0.5rem 0 1rem" }}>
          {event.title}
        </h1>
        {bands.length > 0 && (
          <ul
            aria-label="Bands"
            style={{ listStyle: "none", padding: 0, margin: "0 0 1rem", display: "grid", gap: 4 }}
          >
            {bands.map((name) => (
              <li
                key={name}
                style={{
                  ...ink,
                  fontSize: bands.length > 6 ? "1.1rem" : "1.4rem",
                  fontWeight: 700,
                  overflowWrap: "anywhere",
                }}
              >
                {name}
              </li>
            ))}
          </ul>
        )}
        {fallback && <p style={{ ...ink, fontSize: "1.4rem", marginBottom: "1rem" }}>{fallback}</p>}
        <p style={{ ...ink, fontSize: "1.5rem", fontWeight: 700 }}>
          {showLongDay(event.startsAt)} · {showTime(event.startsAt)}
        </p>
        <p style={{ ...ink, fontSize: "1.2rem", marginTop: "0.5rem" }}>{where}</p>
        <p style={{ ...ink, fontSize: "1.2rem", marginTop: "0.5rem" }}>
          {priceText(event, "Free")}
        </p>
        {qr && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qr}
            alt={`QR code for ${link}`}
            width={260}
            height={260}
            style={{ display: "block", margin: "2rem auto 0.75rem", imageRendering: "pixelated" }}
          />
        )}
        <p style={{ ...ink, fontSize: "1.3rem", fontWeight: 700 }}>{link}</p>
        <p style={{ ...ink, fontSize: "0.9rem", marginTop: "0.5rem" }}>
          Scan or type the link to say you&apos;re going · BardFinder
        </p>
      </article>
    </div>
  );
}
