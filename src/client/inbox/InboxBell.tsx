"use client";

import { getApolloContext, useQuery } from "@apollo/client/react";
import { Bell as BellIcon } from "lucide-react";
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
      className="h-stk"
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textDecoration: "none",
        flexShrink: 0,
        background: unread > 0 ? "#f2d184" : "#fbf4e3",
      }}
    >
      <BellIcon size={size * 0.48} strokeWidth={2.3} aria-hidden />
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
            background: "#c8714f",
            border: "2px solid #241c2b",
            color: "#fbf4e3",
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
