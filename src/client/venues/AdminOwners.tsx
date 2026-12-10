"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ADMIN_VENUE_OWNERS_QUERY } from "@/client/operations";
import { inputStyle } from "./form-ui";
import { VenueManagerTools } from "./VenueManagerTools";

// The admin page's Owners tab: every venue someone runs (or has been asked to), or any venue
// found by name, with who runs it and the tools to change that.

export function AdminOwners() {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const { data, loading } = useQuery(ADMIN_VENUE_OWNERS_QUERY, {
    variables: { search: search.length >= 2 ? search : null },
    fetchPolicy: "cache-and-network",
  });
  const venues = data?.adminVenueOwners ?? [];

  return (
    <div>
      <label htmlFor="owner-search" style={{ position: "absolute", left: -9999 }}>
        Find a Venue
      </label>
      <input
        id="owner-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Find any venue by name…"
        style={{ ...inputStyle, marginBottom: 10 }}
      />
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "12px", margin: "0 0 10px" }}>
        {search.length >= 2
          ? `Venues named like "${search}"`
          : "Venues with a manager or a request waiting"}
      </p>
      {loading && !data && (
        <div className="skeleton" style={{ height: 120, borderRadius: "1.25rem" }} />
      )}
      {data && venues.length === 0 && (
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", textAlign: "center" }}>
          No venues found
        </p>
      )}
      {venues.map((v) => (
        <div
          key={v.id}
          style={{
            background: "rgba(10,10,30,0.9)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "1.25rem",
            padding: "14px",
            marginBottom: 10,
          }}
        >
          <Link
            href={`/venue/${v.id}`}
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 800,
              color: "white",
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            {v.name}
          </Link>
          {v.address && (
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "11px", margin: "2px 0 8px" }}>
              📍 {v.address}
            </p>
          )}
          <VenueManagerTools venue={v} />
        </div>
      ))}
    </div>
  );
}
