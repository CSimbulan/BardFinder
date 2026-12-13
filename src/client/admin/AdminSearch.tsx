"use client";

import { useQuery } from "@apollo/client/react";
import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ADMIN_SEARCH_QUERY } from "@/client/operations";
import { inputStyle } from "@/client/venues/form-ui";
import type { AdminHitFieldsFragment } from "@/gql/graphql";
import { ADMIN_SEARCH_MIN, adminPath, isAdminKind } from "@/lib/admin";

// The search box at the top of the admin page: venues, shows, players and bands in one go.

const GROUPS = [
  ["venues", "Venues"],
  ["shows", "Shows"],
  ["players", "Players"],
  ["bands", "Bands"],
] as const;

export function AdminSearch() {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const ready = search.length >= ADMIN_SEARCH_MIN;
  const { data, loading } = useQuery(ADMIN_SEARCH_QUERY, {
    variables: { text: search },
    skip: !ready,
    fetchPolicy: "cache-and-network",
  });
  const found = ready ? data?.adminSearch : undefined;
  const total = found ? GROUPS.reduce((n, [key]) => n + found[key].length, 0) : 0;

  return (
    <section style={{ marginBottom: 16 }}>
      <label htmlFor="admin-search" style={{ position: "absolute", left: -9999 }}>
        Search everything
      </label>
      <div style={{ position: "relative" }}>
        <Search
          size={18}
          aria-hidden
          style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }}
        />
        <input
          id="admin-search"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search venues, shows, players, bands…"
          style={{ ...inputStyle, paddingLeft: 40 }}
        />
      </div>
      <p style={{ color: "#5d5163", fontSize: 12, margin: "6px 2px 0" }}>
        Names, addresses, short links, show codes, friend codes, or a whole email.
      </p>

      {ready && (
        <div className="h-stk" style={{ marginTop: 10, padding: "8px 12px" }}>
          {loading && !found && <p style={{ margin: 6, fontWeight: 700 }}>Searching…</p>}
          {found && total === 0 && (
            <p style={{ margin: 6, fontWeight: 700 }}>Nothing matches “{search}”.</p>
          )}
          {found &&
            GROUPS.map(([key, label]) =>
              found[key].length ? (
                <div key={key} style={{ margin: "6px 0 10px" }}>
                  <h2 className="h-lbl" style={{ margin: "4px 0 6px" }}>
                    {label}
                  </h2>
                  {found[key].map((hit) => (
                    <AdminHitRow key={hit.id} hit={hit} />
                  ))}
                </div>
              ) : null,
            )}
        </div>
      )}
    </section>
  );
}

/** One result: its name, a line under it, any warnings, and a link to its page. */
export function AdminHitRow({ hit }: { hit: AdminHitFieldsFragment }) {
  if (!isAdminKind(hit.kind)) return null;
  return (
    <Link
      href={adminPath(hit.kind, hit.id)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 4px",
        borderTop: "1px solid #241c2b22",
        color: "#241c2b",
        textDecoration: "none",
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 700 }}>{hit.title}</span>
        <span
          style={{
            display: "block",
            fontSize: 12,
            color: "#5d5163",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {hit.subtitle}
        </span>
      </span>
      {hit.flags.map((f) => (
        <AdminFlag key={f} flag={f} />
      ))}
      <ChevronRight size={18} aria-hidden />
    </Link>
  );
}

/** A small warning chip: red for problems, grey for the rest. */
export function AdminFlag({ flag }: { flag: string }) {
  const bad = /hidden|cancelled|left to admins|closed|not confirmed/i.test(flag);
  return (
    <span
      style={{
        flexShrink: 0,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        padding: "3px 7px",
        borderRadius: 999,
        border: "1.5px solid #241c2b",
        background: bad ? "#f3b8b0" : "#efe6d2",
      }}
    >
      {flag}
    </span>
  );
}
