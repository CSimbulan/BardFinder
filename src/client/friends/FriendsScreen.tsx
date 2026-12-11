"use client";

import { useLazyQuery, useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import {
  CANCEL_FRIEND_REQUEST,
  FRIENDS_QUERY,
  ME_QUERY,
  PLAYER_BY_FRIEND_CODE,
  REMOVE_FRIEND,
  RESPOND_TO_FRIEND_REQUEST,
  SEND_FRIEND_REQUEST,
} from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { showDay } from "@/lib/events";
import { normaliseFriendCode } from "@/lib/friends";
import { cardStyle, FriendAvatar, RemoveFriendDialog, type FriendPlayer } from "./shared";

// The Friends page, ported from the old app: your friend code, add a friend by theirs, your
// friends and your requests. Friends now open a profile; the old "online" dot and the shows and
// points comparison are gone (we don't show presence, check-ins or points to friends).

type Tab = "friends" | "requests";

const pillButton = (background: string, color = "#241c2b", border = "none") =>
  ({
    background,
    border,
    borderRadius: 999,
    padding: "6px 14px",
    color,
    fontWeight: 700,
    fontSize: "12px",
    cursor: "pointer",
    whiteSpace: "nowrap",
  }) as const;

const blueButton = pillButton("linear-gradient(135deg,#9cc6e6,#b9a6e3)");
const redButton = pillButton(
  "rgba(242,178,166,0.15)",
  "#f2b2a6",
  "1px solid rgba(242,178,166,0.3)",
);

export function FriendsScreen() {
  const { data: me } = useQuery(ME_QUERY);
  const { data, loading } = useQuery(FRIENDS_QUERY, { fetchPolicy: "cache-and-network" });
  const refetch = { refetchQueries: [FRIENDS_QUERY] };
  const [lookUp, lookup] = useLazyQuery(PLAYER_BY_FRIEND_CODE, { fetchPolicy: "network-only" });
  const [send, { loading: sending }] = useMutation(SEND_FRIEND_REQUEST, refetch);
  const [respond] = useMutation(RESPOND_TO_FRIEND_REQUEST, refetch);
  const [cancel] = useMutation(CANCEL_FRIEND_REQUEST, refetch);
  const [remove, { loading: removing }] = useMutation(REMOVE_FRIEND, refetch);
  const { show, toast } = useToast();
  const [tab, setTab] = useState<Tab>("friends");
  const [code, setCode] = useState("");
  const [searchedFor, setSearchedFor] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [removing_, setRemoving] = useState<FriendPlayer | null>(null);

  const myCode = me?.me?.profile?.friendCode ?? "------";
  const friends = data?.friends ?? [];
  const incoming = data?.friendRequests ?? [];
  const sent = data?.sentFriendRequests ?? [];
  const typed = normaliseFriendCode(code);
  const found = searchedFor === typed ? lookup.data?.playerByFriendCode : undefined;
  const lookupError = searchedFor === typed && lookup.error ? errorMessage(lookup.error) : null;

  const act = async (work: () => Promise<unknown>, success?: string) => {
    try {
      await work();
      if (success) show(success, "green");
    } catch (err) {
      soundError();
      show(errorMessage(err), "red");
    }
  };

  const find = () => {
    if (!typed) return;
    setSearchedFor(typed);
    void lookUp({ variables: { code: typed } });
  };

  const add = (player: FriendPlayer) =>
    act(async () => {
      const result = await send({ variables: { code: typed! } });
      const now = result.data?.sendFriendRequest;
      soundBuy();
      show(
        now?.relation === "FRIENDS"
          ? `You and ${player.playerName} are friends! 🎵`
          : `Friend request sent to ${player.playerName}! 🎵`,
        "green",
      );
      setCode("");
      setSearchedFor(null);
    });

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(myCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      show("Couldn't copy. Select the code and copy it instead.", "red");
    }
  };

  const foundAction = (player: FriendPlayer) => {
    switch (player.relation) {
      case "FRIENDS":
        return (
          <span style={{ color: "#2f7048", fontWeight: 700, fontSize: "12px" }}>✓ Friends</span>
        );
      case "REQUEST_SENT":
        return (
          <span style={{ color: "#241c2b", fontWeight: 700, fontSize: "12px" }}>Request Sent</span>
        );
      case "REQUEST_RECEIVED":
        return (
          <button type="button" onClick={() => add(player)} disabled={sending} style={blueButton}>
            Accept
          </button>
        );
      default:
        return (
          <button type="button" onClick={() => add(player)} disabled={sending} style={blueButton}>
            + Add
          </button>
        );
    }
  };

  return (
    <div className="page-enter" style={{ padding: "0 1rem 6rem", maxWidth: 600, margin: "0 auto" }}>
      {toast}
      <PageHeader title="👥 Friends" subtitle="See who's going to shows" />
      {/* The old page's big title, as text: the header above is the page's heading. */}
      <div style={{ textAlign: "center", margin: "16px 0 24px" }}>
        <p
          aria-hidden
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "2rem",
            margin: "0 0 4px",
          }}
        >
          👥 Friends
        </p>
        <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>
          See who&apos;s going to the same shows
        </p>
      </div>

      {/* My friend code */}
      <div
        style={{
          background: "linear-gradient(135deg,rgba(156,198,230,0.1),rgba(185,166,227,0.1))",
          border: "1px solid rgba(156,198,230,0.25)",
          borderRadius: "1.25rem",
          padding: "1.25rem",
          marginBottom: 16,
        }}
      >
        <p
          style={{
            color: "#5d5163",
            fontSize: "10px",
            fontWeight: 700,
            letterSpacing: "0.15em",
            margin: "0 0 8px",
          }}
        >
          YOUR FRIEND CODE
        </p>
        <div
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}
        >
          <span
            data-testid="my-friend-code"
            style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 900,
              fontSize: "2rem",
              color: "#2f6584",
              letterSpacing: "0.2em",
              textShadow: "0 0 20px rgba(156,198,230,0.5)",
            }}
          >
            {myCode}
          </span>
          <button
            type="button"
            onClick={copyCode}
            style={{
              background: copied ? "rgba(166,217,185,0.2)" : "rgba(156,198,230,0.15)",
              border: `1px solid ${copied ? "rgba(166,217,185,0.4)" : "rgba(156,198,230,0.3)"}`,
              borderRadius: 999,
              padding: "6px 14px",
              color: copied ? "#2f7048" : "#2f6584",
              fontWeight: 700,
              fontSize: "12px",
              cursor: "pointer",
            }}
          >
            {copied ? "✓ Copied!" : "📋 Copy"}
          </button>
        </div>
        <p style={{ color: "#5d5163", fontSize: "11px", margin: "8px 0 0" }}>
          Share this code with friends — no email or real name exposed
        </p>
      </div>

      {/* Add by code */}
      <div style={{ ...cardStyle, marginBottom: 16 }}>
        <label htmlFor="friend-code" className="section-title" style={{ display: "block" }}>
          ADD FRIEND BY CODE
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            find();
          }}
          style={{ display: "flex", gap: 8 }}
        >
          <input
            id="friend-code"
            style={{
              flex: 1,
              minWidth: 0,
              padding: "10px 14px",
              borderRadius: "0.75rem",
              border: "1px solid rgba(156,198,230,0.3)",
              background: "rgba(36,28,43,0.06)",
              color: "#241c2b",
              fontSize: "15px",
              outline: "none",
              letterSpacing: "0.1em",
              fontWeight: 700,
              textTransform: "uppercase",
            }}
            placeholder="ENTER CODE"
            autoComplete="off"
            autoCapitalize="characters"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 7))}
            maxLength={7}
          />
          <button
            type="submit"
            disabled={!typed || lookup.loading}
            style={{
              padding: "10px 16px",
              background: "linear-gradient(135deg,#9cc6e6,#b9a6e3)",
              border: "none",
              borderRadius: "0.75rem",
              color: "#241c2b",
              fontWeight: 700,
              fontSize: "13px",
              cursor: typed ? "pointer" : "default",
              opacity: typed ? 1 : 0.5,
            }}
          >
            {lookup.loading && searchedFor === typed ? "..." : "Find"}
          </button>
        </form>

        {lookupError && (
          <p role="alert" style={{ color: "#a83a2a", fontSize: "12px", margin: "8px 0 0" }}>
            {lookupError}
          </p>
        )}
        {searchedFor === typed && !lookup.loading && !lookupError && found === null && (
          <p role="status" style={{ color: "#5d5163", fontSize: "12px", margin: "8px 0 0" }}>
            No player has that code.
          </p>
        )}
        {found && (
          <div
            style={{
              marginTop: 12,
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "10px",
              background: "rgba(156,198,230,0.08)",
              border: "1px solid rgba(156,198,230,0.2)",
              borderRadius: "0.75rem",
            }}
          >
            <FriendAvatar player={found} size={44} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ color: "#241c2b", fontWeight: 700, margin: 0, fontSize: "14px" }}>
                {found.playerName}
              </p>
              <p style={{ color: "#5d5163", margin: 0, fontSize: "11px" }}>Level {found.level}</p>
            </div>
            {foundAction(found)}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div role="tablist" style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {(
          [
            ["friends", `🎵 Friends (${friends.length})`],
            ["requests", `📨 Requests (${incoming.length})`],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            style={{
              flex: 1,
              padding: "9px",
              borderRadius: 999,
              fontWeight: 700,
              fontSize: "12px",
              border: "1px solid",
              cursor: "pointer",
              background:
                tab === t ? "linear-gradient(135deg,#9cc6e6,#b9a6e3)" : "rgba(251,244,227,0.6)",
              color: tab === t ? "#241c2b" : "#241c2b",
              borderColor: tab === t ? "#9cc6e6" : "rgba(36,28,43,0.1)",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div style={{ textAlign: "center", padding: 40 }}>
          <div
            style={{
              width: 32,
              height: 32,
              border: "3px solid rgba(156,198,230,0.3)",
              borderTop: "3px solid #9cc6e6",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
              margin: "0 auto",
            }}
          />
        </div>
      ) : tab === "friends" ? (
        friends.length === 0 ? (
          <div style={{ textAlign: "center", padding: "3rem" }}>
            <div aria-hidden style={{ fontSize: "3rem", marginBottom: 12 }}>
              👥
            </div>
            <p style={{ color: "#241c2b", fontWeight: 700, margin: "0 0 4px" }}>No friends yet</p>
            <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>
              Share your friend code to connect!
            </p>
          </div>
        ) : (
          friends.map((f) => {
            const next = f.goingTo?.[0];
            return (
              <div key={f.id} style={cardStyle}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <FriendAvatar player={f} size={52} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link
                      href={`/friends/${f.id}`}
                      style={{
                        color: "#241c2b",
                        fontWeight: 800,
                        fontFamily: "'Space Mono', monospace",
                        textDecoration: "none",
                        display: "block",
                        margin: "0 0 2px",
                      }}
                    >
                      {f.playerName}
                    </Link>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <span className="pill pill-cyan">Lvl {f.level}</span>
                      <span
                        style={{
                          color: "#5d5163",
                          fontSize: "11px",
                          alignSelf: "center",
                        }}
                      >
                        🏆 {f.achievements?.length ?? 0} trophies
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRemoving(f)}
                    aria-label={`Remove ${f.playerName}`}
                    style={{
                      background: "rgba(242,178,166,0.08)",
                      border: "1px solid rgba(242,178,166,0.2)",
                      borderRadius: 999,
                      padding: "5px 10px",
                      color: "#a83a2a",
                      fontWeight: 700,
                      fontSize: "11px",
                      cursor: "pointer",
                    }}
                  >
                    Remove
                  </button>
                </div>
                <div
                  style={{
                    marginTop: 10,
                    padding: "10px 12px",
                    background: "rgba(36,28,43,0.03)",
                    borderRadius: "0.75rem",
                    border: "1px solid rgba(36,28,43,0.05)",
                  }}
                >
                  <p className="section-title" style={{ marginBottom: 6 }}>
                    NEXT SHOW
                  </p>
                  {next ? (
                    <Link
                      href={`/event/${next.id}`}
                      style={{
                        color: "#2f6584",
                        fontWeight: 700,
                        fontSize: "13px",
                        textDecoration: "none",
                      }}
                    >
                      🎵 {next.title} · {showDay(next.startsAt, { comma: true })}
                    </Link>
                  ) : (
                    <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
                      Not going to any shows yet
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )
      ) : incoming.length === 0 && sent.length === 0 ? (
        <div style={{ textAlign: "center", padding: "3rem" }}>
          <p style={{ color: "#241c2b", fontWeight: 700 }}>No pending requests</p>
        </div>
      ) : (
        <>
          {incoming.map((r) => (
            <div key={r.id} style={cardStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <FriendAvatar player={r.from} size={48} />
                <div style={{ flex: 1, minWidth: 120 }}>
                  <p style={{ color: "#241c2b", fontWeight: 700, margin: 0 }}>
                    {r.from.playerName}
                  </p>
                  <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
                    wants to be friends
                  </p>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() =>
                      act(
                        () => respond({ variables: { id: r.id, accept: true } }),
                        `You and ${r.from.playerName} are friends! 🎵`,
                      )
                    }
                    style={pillButton("#a6d9b9")}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      act(
                        () => respond({ variables: { id: r.id, accept: false } }),
                        "Request declined",
                      )
                    }
                    style={redButton}
                  >
                    Decline
                  </button>
                </div>
              </div>
            </div>
          ))}
          {sent.length > 0 && (
            <p className="section-title" style={{ margin: "16px 0 8px" }}>
              WAITING FOR THEM
            </p>
          )}
          {sent.map((r) => (
            <div key={r.id} style={cardStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <FriendAvatar player={r.to} size={40} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: "#241c2b", fontWeight: 700, margin: 0 }}>{r.to.playerName}</p>
                  <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
                    Request sent {showDay(r.createdAt, { comma: true })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    act(() => cancel({ variables: { id: r.id } }), "Request cancelled")
                  }
                  style={pillButton("transparent", "#9cc6e6", "1px solid rgba(156,198,230,0.4)")}
                >
                  Cancel Request
                </button>
              </div>
            </div>
          ))}
        </>
      )}

      <RemoveFriendDialog
        friend={removing_}
        busy={removing}
        onClose={() => setRemoving(null)}
        onRemove={async () => {
          const friend = removing_;
          if (!friend) return;
          await act(
            () => remove({ variables: { playerId: friend.id } }),
            `${friend.playerName} removed`,
          );
          setRemoving(null);
        }}
      />
    </div>
  );
}
