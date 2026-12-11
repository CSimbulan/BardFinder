"use client";

import { useLazyQuery, useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { UserPlus, Users } from "lucide-react";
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

const pillButton = (background: string, color = "#241c2b", border = "2.5px solid #241c2b") =>
  ({
    background,
    border,
    borderRadius: 999,
    padding: "7px 14px",
    color,
    fontWeight: 700,
    fontSize: "13px",
    fontFamily: "inherit",
    boxShadow: "0 2px 0 #241c2b",
    cursor: "pointer",
    whiteSpace: "nowrap",
  }) as const;

const blueButton = pillButton("#9cc6e6");
const redButton = pillButton("#f2b2a6");

const OUT_COLORS = ["#eea6bd", "#b9a6e3", "#9cc6e6", "#a6d9b9", "#f2d184", "#efb187"];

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

  const myCode = me?.me?.profile?.friendCode ?? "Loading…";
  const friends = data?.friends ?? [];
  const incoming = data?.friendRequests ?? [];
  const sent = data?.sentFriendRequests ?? [];
  // Friends going to a show today, for the "Out tonight" cards.
  const todayKey = new Date().toDateString();
  const outTonight = friends.flatMap((f) => {
    const show = f.goingTo?.find((g) => new Date(g.startsAt).toDateString() === todayKey);
    return show ? [{ friend: f, show }] : [];
  });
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
      {/* HFriends header: mint band, big title, how many are out tonight, and + to add */}
      <header
        style={{
          position: "relative",
          height: 96,
          margin: "0 calc(50% - 50vw) 18px",
          background: "#a6d9b9",
          borderBottom: "2.5px solid #241c2b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <h1 className="h-disp" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>
          Friends
        </h1>
        <span style={{ marginTop: 6, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em" }}>
          {outTonight.length} OUT TONIGHT
        </span>
        <a
          href="#add-friend"
          aria-label="Add a friend"
          className="h-stk"
          style={{
            position: "absolute",
            right: 14,
            top: 20,
            width: 52,
            height: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#241c2b",
          }}
        >
          <UserPlus size={24} strokeWidth={2.4} aria-hidden />
        </a>
      </header>

      {outTonight.length > 0 && (
        <section style={{ marginBottom: 22 }}>
          <h2 className="h-lbl" style={{ margin: "0 2px 10px" }}>
            Out tonight
          </h2>
          <div
            className="no-scrollbar"
            style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 6 }}
          >
            {outTonight.map(({ friend, show }, i) => (
              <Link
                key={friend.id}
                href={`/event/${show.id}`}
                className="h-stk"
                style={{
                  flex: "0 0 112px",
                  minHeight: 156,
                  padding: "10px 8px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 5,
                  textDecoration: "none",
                  color: "#241c2b",
                  background: OUT_COLORS[i % OUT_COLORS.length],
                }}
              >
                <span
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: "50%",
                    background: "#fbf4e3",
                    border: "2.5px solid #241c2b",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <FriendAvatar player={friend} size={52} />
                </span>
                <span style={{ fontSize: 15, fontWeight: 700, textAlign: "center" }}>
                  {friend.playerName}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textAlign: "center",
                    lineHeight: 1.3,
                    textTransform: "uppercase",
                  }}
                >
                  {show.title}
                </span>
                <span className="eq" aria-hidden style={{ height: 10, gap: 1.5 }}>
                  <i style={{ width: 2.5 }} />
                  <i style={{ width: 2.5 }} />
                  <i style={{ width: 2.5 }} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <h2 className="h-lbl" style={{ margin: "0 2px 10px" }}>
        Everyone
      </h2>

      {/* Tabs */}
      <div role="tablist" style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {(
          [
            ["friends", `Friends (${friends.length})`],
            ["requests", `Requests (${incoming.length})`],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={tab === t ? "h-chip on" : "h-chip"}
            style={{ flex: 1, justifyContent: "center", cursor: "pointer" }}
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
            <Users
              size={44}
              strokeWidth={2}
              aria-hidden
              style={{ margin: "0 auto 12px", display: "block" }}
            />
            <p style={{ color: "#241c2b", fontWeight: 700, margin: "0 0 4px" }}>No friends yet</p>
            <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>
              Share your friend code to connect!
            </p>
          </div>
        ) : (
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            {friends.map((f, i) => {
              const next = f.goingTo?.[0];
              return (
                <li
                  key={f.id}
                  className="h-stk"
                  style={{
                    minHeight: 60,
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "8px 12px 8px 8px",
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 44,
                      height: 44,
                      flex: "none",
                      borderRadius: "50%",
                      background: OUT_COLORS[i % OUT_COLORS.length],
                      border: "2.5px solid #241c2b",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 15,
                      fontWeight: 700,
                    }}
                  >
                    {Array.from(f.playerName).slice(0, 2).join("").toUpperCase()}
                  </span>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
                    <Link
                      href={`/friends/${f.id}`}
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: "#241c2b",
                        textDecoration: "none",
                      }}
                    >
                      {f.playerName}
                    </Link>
                    <span
                      style={{
                        fontSize: 13,
                        color: "#5d5163",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {next ? (
                        <Link href={`/event/${next.id}`} style={{ color: "inherit" }}>
                          Going to {next.title} · {showDay(next.startsAt, { comma: true })}
                        </Link>
                      ) : (
                        "Not going to any shows yet"
                      )}
                    </span>
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      padding: "2px 7px",
                      border: "2px solid #241c2b",
                      borderRadius: 3,
                      flex: "none",
                    }}
                  >
                    LV {f.level}
                  </span>
                </li>
              );
            })}
          </ul>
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
                  style={pillButton("#fbf4e3")}
                >
                  Cancel Request
                </button>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Add a friend: your code to share, and a friend's code to look up */}
      <section id="add-friend" style={{ marginTop: 26, scrollMarginTop: 20 }}>
        <h2 className="h-lbl" style={{ margin: "0 2px 10px" }}>
          Add a friend
        </h2>
        {/* My friend code */}
        <div
          style={{
            background: "#fbf4e3",
            border: "2px solid #241c2b",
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
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <span
              data-testid="my-friend-code"
              style={{
                fontFamily: "'Space Mono', monospace",
                fontWeight: 900,
                fontSize: "2rem",
                color: "#241c2b",
                letterSpacing: "0.2em",
              }}
            >
              {myCode}
            </span>
            <button
              type="button"
              onClick={copyCode}
              style={{
                background: copied ? "#a6d9b9" : "#f2d184",
                border: "2.5px solid #241c2b",
                boxShadow: "0 3px 0 #241c2b",
                borderRadius: 999,
                padding: "6px 14px",
                color: "#241c2b",
                fontWeight: 700,
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              {copied ? "✓ Copied!" : "Copy"}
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
                border: "2px solid #241c2b",
                background: "#fbf4e3",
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
                background: "#9cc6e6",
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
                border: "2px solid #241c2b",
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
      </section>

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
