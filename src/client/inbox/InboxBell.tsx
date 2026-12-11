"use client";

import { getApolloContext, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useContext } from "react";
import { INBOX_UNREAD_QUERY } from "@/client/operations";

// The Inbox button everyone has: on the map and in page headers, with how many things are new or
// waiting for an answer. The count comes from the query the app shell polls.

/** Nothing on pages outside the app (the legal pages), which have no API client. */
export function InboxBell({ size = 40 }: { size?: number }) {
  const { client } = useContext(getApolloContext());
  return client ? <Bell size={size} /> : null;
}

function Bell({ size }: { size: number }) {
  const { data } = useQuery(INBOX_UNREAD_QUERY, { fetchPolicy: "cache-first" });
  const unread = data?.inboxUnread ?? 0;
  return (
    <Link
      href="/inbox"
      aria-label={unread > 0 ? `Inbox, ${unread} new` : "Inbox"}
      title="Inbox"
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: "50%",
        background: "rgba(15,15,40,0.9)",
        border: `2px solid ${unread > 0 ? "rgba(251,191,36,0.6)" : "rgba(255,255,255,0.15)"}`,
        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.45,
        textDecoration: "none",
        flexShrink: 0,
      }}
    >
      <span aria-hidden>🔔</span>
      {unread > 0 && (
        <span
          aria-hidden
          style={{
            position: "absolute",
            top: -4,
            right: -4,
            minWidth: 18,
            height: 18,
            padding: "0 4px",
            borderRadius: 999,
            background: "#ef4444",
            border: "2px solid #0a0a1e",
            color: "white",
            fontSize: "10px",
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
