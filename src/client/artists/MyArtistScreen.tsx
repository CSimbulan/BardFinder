"use client";

import { HandleBox } from "@/client/components/HandleBox";
import { useLazyQuery, useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { EventCardSkeleton } from "@/client/events/shared";
import {
  ASK_TO_JOIN_LINEUP,
  DELETE_ARTIST_PROFILE,
  EVENT_BY_INVITE_CODE_QUERY,
  MY_ARTIST_PROFILE_QUERY,
  REMOVE_FROM_LINEUP,
  RESPOND_TO_LINEUP_INVITE,
  SAVE_ARTIST_PROFILE,
} from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { cardStyle, ErrorNote, Field, gradientButton, inputStyle } from "@/client/venues/form-ui";
import type { ArtistFieldsFragment, EventFieldsFragment } from "@/gql/graphql";
import {
  ARTIST_BIO_MAX,
  ARTIST_GENRE_MAX,
  ARTIST_GENRES,
  ARTIST_LINKS,
  ARTIST_NAME_MAX,
  artistProfileSchema,
  isListedGenre,
  normaliseInviteCode,
  OTHER_GENRE,
} from "@/lib/artists";
import { genreLabel } from "@/lib/character";
import { showDay, showTime } from "@/lib/events";
import { firstProblem } from "@/lib/venue-forms";
import { ArtistHeader } from "./parts";

// The artist's own page ("Artist Profile"): make or edit the profile, answer invites from
// organisers, ask to join a show with its invite code, and see the shows you're playing.

const smallTitle: CSSProperties = {
  color: "#5d5163",
  fontSize: "11px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  margin: "0 0 10px",
};

const pill = (bg: string, color: string, border = "none"): CSSProperties => ({
  padding: "7px 14px",
  borderRadius: 999,
  background: bg,
  color,
  border,
  fontWeight: 700,
  fontSize: "12px",
  cursor: "pointer",
  whiteSpace: "nowrap",
});

const linkPlaceholders: Record<string, string> = {
  spotify: "open.spotify.com/artist/...",
  appleMusic: "music.apple.com/...",
  bandcamp: "yourband.bandcamp.com",
  soundcloud: "soundcloud.com/yourband",
  instagram: "@yourband",
  website: "yourband.com",
};

type FormState = Record<
  "name" | "genre" | "otherGenre" | "bio" | (typeof ARTIST_LINKS)[number]["key"],
  string
>;

const formFrom = (artist: ArtistFieldsFragment | null | undefined): FormState => {
  const genre = artist?.genre ?? "rock";
  const listed = isListedGenre(genre);
  return {
    name: artist?.name ?? "",
    // A genre the artist typed in shows as "Other" with their text in the box below.
    genre: listed ? genre : OTHER_GENRE,
    otherGenre: listed ? "" : genre,
    bio: artist?.bio ?? "",
    spotify: artist?.links.spotify ?? "",
    appleMusic: artist?.links.appleMusic ?? "",
    bandcamp: artist?.links.bandcamp ?? "",
    soundcloud: artist?.links.soundcloud ?? "",
    instagram: artist?.links.instagram ?? "",
    website: artist?.links.website ?? "",
  };
};

/** One show in a list: when and where, linking to its page. */
function ShowLine({ event }: { event: EventFieldsFragment }) {
  return (
    <Link href={`/event/${event.id}`} style={{ textDecoration: "none", minWidth: 0, flex: 1 }}>
      <p
        style={{
          color: "#241c2b",
          fontWeight: 700,
          fontSize: "14px",
          margin: "0 0 2px",
          overflowWrap: "anywhere",
        }}
      >
        {event.title}
      </p>
      <p style={{ color: "#5d5163", fontSize: "12px", margin: 0 }}>
        {showDay(event.startsAt, { comma: true })} · {showTime(event.startsAt)} · {event.venue.name}
      </p>
    </Link>
  );
}

const rowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "12px 0",
  borderTop: "2px solid #241c2b",
  flexWrap: "wrap",
};

function ArtistForm({
  artist,
  onDone,
}: {
  artist: ArtistFieldsFragment | null;
  onDone: (saved: boolean) => void;
}) {
  const [form, setForm] = useState<FormState>(() => formFrom(artist));
  const [error, setError] = useState<string | null>(null);
  const [save, { loading }] = useMutation(SAVE_ARTIST_PROFILE, {
    refetchQueries: [MY_ARTIST_PROFILE_QUERY],
  });

  const submit = async () => {
    const { otherGenre, ...fields } = form;
    const input = {
      ...fields,
      genre: form.genre === OTHER_GENRE ? otherGenre : form.genre,
      bio: form.bio || null,
      ...Object.fromEntries(ARTIST_LINKS.map(({ key }) => [key, form[key] || null])),
    };
    const problem = firstProblem(artistProfileSchema, input);
    if (problem) {
      setError(problem);
      soundError();
      return;
    }
    try {
      await save({ variables: { input } });
      soundBuy();
      onDone(true);
    } catch (err) {
      setError(errorMessage(err));
      soundError();
    }
  };

  const set = (key: keyof FormState) => (value: string) => setForm({ ...form, [key]: value });

  return (
    <form
      style={cardStyle}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h2
        style={{
          color: "#241c2b",
          fontFamily: "'Space Mono', monospace",
          fontWeight: 800,
          fontSize: "1.1rem",
          margin: "0 0 16px",
        }}
      >
        {artist ? "Edit Artist Profile" : "Make Your Artist Profile"}
      </h2>
      {!artist && (
        <p style={{ color: "#241c2b", fontSize: "13px", margin: "0 0 16px" }}>
          Your artist or band page. Organisers can find you and invite you to their lineups, and
          anyone can see it. Your player name isn&apos;t shown on it.
        </p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Field id="artist-name" label="ARTIST / BAND NAME *">
          <input
            id="artist-name"
            value={form.name}
            maxLength={ARTIST_NAME_MAX}
            onChange={(e) => set("name")(e.target.value)}
            placeholder="Your band name"
            style={inputStyle}
          />
        </Field>
        <Field id="artist-genre" label="MAIN GENRE *">
          <select
            id="artist-genre"
            value={form.genre}
            onChange={(e) => set("genre")(e.target.value)}
            style={{ ...inputStyle, textTransform: "capitalize" }}
          >
            {ARTIST_GENRES.map((g) => (
              <option key={g} value={g}>
                {genreLabel(g)}
              </option>
            ))}
            <option value={OTHER_GENRE}>Other</option>
          </select>
        </Field>
        {form.genre === OTHER_GENRE && (
          <Field id="artist-other-genre" label="YOUR GENRE *">
            <input
              id="artist-other-genre"
              value={form.otherGenre}
              maxLength={ARTIST_GENRE_MAX}
              onChange={(e) => set("otherGenre")(e.target.value)}
              placeholder="e.g. Sea shanties"
              style={inputStyle}
            />
          </Field>
        )}
        <Field id="artist-bio" label="BIO (optional)" hint={`${form.bio.length}/${ARTIST_BIO_MAX}`}>
          <textarea
            id="artist-bio"
            value={form.bio}
            maxLength={ARTIST_BIO_MAX}
            rows={3}
            onChange={(e) => set("bio")(e.target.value)}
            placeholder="Who you are and what you play"
            style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
          />
        </Field>
        <p style={{ ...smallTitle, margin: "6px 0 0" }}>MUSIC LINKS (optional)</p>
        {ARTIST_LINKS.map(({ key, label }) => (
          <Field key={key} id={`artist-${key}`} label={label.toUpperCase()}>
            <input
              id={`artist-${key}`}
              value={form[key]}
              maxLength={300}
              inputMode="url"
              autoCapitalize="none"
              onChange={(e) => set(key)(e.target.value)}
              placeholder={linkPlaceholders[key]}
              style={inputStyle}
            />
          </Field>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20 }}>
        <button type="submit" disabled={loading} style={gradientButton(!loading)}>
          {loading ? "Saving..." : artist ? "Save Profile" : "Create Profile"}
        </button>
        {artist && (
          <button
            type="button"
            className="bf-button bf-button-outlined"
            onClick={() => onDone(false)}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

/** "Have an invite code?": find the show, then ask to join its lineup. */
function JoinByCode({ onAsked }: { onAsked: (title: string) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [find, { data, loading: finding }] = useLazyQuery(EVENT_BY_INVITE_CODE_QUERY, {
    fetchPolicy: "network-only",
  });
  const [ask, { loading: asking }] = useMutation(ASK_TO_JOIN_LINEUP, {
    refetchQueries: [MY_ARTIST_PROFILE_QUERY],
  });
  const [looked, setLooked] = useState(false);
  const found = looked ? data?.eventByInviteCode : null;

  const lookUp = async () => {
    setError(null);
    const normal = normaliseInviteCode(code);
    if (!normal) {
      setError("Invite codes are 6 letters and numbers");
      return;
    }
    try {
      const result = await find({ variables: { code: normal } });
      if (result.error) throw result.error;
      setLooked(true);
      if (!result.data?.eventByInviteCode) setError("No upcoming show has that code.");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const join = async () => {
    try {
      const result = await ask({ variables: { code } });
      soundBuy();
      onAsked(result.data?.askToJoinLineup.title ?? "the show");
      setCode("");
      setLooked(false);
    } catch (err) {
      soundError();
      setError(errorMessage(err));
    }
  };

  return (
    <section style={cardStyle} aria-labelledby="join-title">
      <h2 id="join-title" style={smallTitle}>
        JOIN A SHOW BY CODE
      </h2>
      <p style={{ color: "#241c2b", fontSize: "12px", margin: "0 0 10px" }}>
        Got an invite code from an organiser? Enter it to ask to join their lineup.
      </p>
      <form
        style={{ display: "flex", gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          void lookUp();
        }}
      >
        <label htmlFor="invite-code" className="sr-only">
          Invite code
        </label>
        <input
          id="invite-code"
          value={code}
          maxLength={10}
          autoCapitalize="characters"
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setLooked(false);
            setError(null);
          }}
          placeholder="ENTER CODE"
          style={{ ...inputStyle, letterSpacing: "0.2em", fontWeight: 800, flex: 1 }}
        />
        <button
          type="submit"
          disabled={finding || code.trim().length === 0}
          className="bf-button bf-button-primary"
        >
          Find
        </button>
      </form>
      {error && (
        <p role="alert" style={{ color: "#a83a2a", fontSize: "12px", margin: "8px 0 0" }}>
          {error}
        </p>
      )}
      {found && (
        <div style={{ ...rowStyle, marginTop: 10 }}>
          <ShowLine event={found} />
          <button type="button" disabled={asking} onClick={join} style={pill("#9cc6e6", "#241c2b")}>
            Ask to Join
          </button>
        </div>
      )}
    </section>
  );
}

export function MyArtistScreen() {
  const {
    data,
    loading,
    refetch: refetchProfile,
  } = useQuery(MY_ARTIST_PROFILE_QUERY, { fetchPolicy: "cache-and-network" });
  const { show, toast } = useToast(3500);
  const [editing, setEditing] = useState(false);
  const refetch = { refetchQueries: [MY_ARTIST_PROFILE_QUERY] };
  const [respond] = useMutation(RESPOND_TO_LINEUP_INVITE, refetch);
  const [remove] = useMutation(REMOVE_FROM_LINEUP, refetch);
  const [deleteProfile, { loading: deleting }] = useMutation(DELETE_ARTIST_PROFILE, refetch);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const artist = data?.myArtistProfile ?? null;

  const act = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      soundBuy();
      show(done, "green");
    } catch (err) {
      soundError();
      show(errorMessage(err), "red");
    }
  };

  return (
    <>
      <PageHeader title="Artist Profile" subtitle="Your band page and lineups" />
      <div
        className="page-enter"
        style={{ padding: "1rem 1rem 6rem", maxWidth: 600, margin: "0 auto" }}
      >
        {toast}
        {loading && !data && <EventCardSkeleton />}

        {data && (!artist || editing) && (
          <ArtistForm
            artist={artist}
            onDone={(saved) => {
              setEditing(false);
              if (saved)
                show(artist ? "Profile saved" : "Your artist profile is live! 🎸", "green");
            }}
          />
        )}

        {artist && !editing && (
          <>
            {artist.hidden && (
              <ErrorNote>
                An admin took your profile down, so only you can see it. It isn&apos;t on any lineup
                or search.
              </ErrorNote>
            )}
            <ArtistHeader
              artistName={artist.name}
              genre={artist.genre}
              bio={artist.bio}
              links={artist.links}
            >
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href={`/artists/${artist.id}`}
                  style={{ ...pill("rgba(156,198,230,0.12)", "#9cc6e6"), textDecoration: "none" }}
                >
                  View My Page →
                </Link>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  style={pill("rgba(36,28,43,0.06)", "#241c2b", "1px solid rgba(36,28,43,0.15)")}
                >
                  Edit Profile
                </button>
              </div>
            </ArtistHeader>

            <HandleBox
              kind="ARTIST"
              id={artist.id}
              current={artist.handle}
              intro="Pick a short link for your band, like your Instagram name. Put it in your bio, on posters or your kick drum."
              onSaved={() => void refetchProfile()}
            />

            {/* Invites from organisers */}
            {(artist.invites?.length ?? 0) > 0 && (
              <section style={cardStyle} aria-labelledby="invites-title">
                <h2 id="invites-title" style={smallTitle}>
                  INVITES ({artist.invites!.length})
                </h2>
                {artist.invites!.map((invite) => (
                  <div key={invite.id} style={rowStyle}>
                    <ShowLine event={invite.event} />
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() =>
                          act(
                            () => respond({ variables: { slotId: invite.id, accept: true } }),
                            `You're on the lineup for ${invite.event.title}! 🎸`,
                          )
                        }
                        style={pill("#a6d9b9", "#241c2b")}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          act(
                            () => respond({ variables: { slotId: invite.id, accept: false } }),
                            "Invite declined",
                          )
                        }
                        style={pill(
                          "rgba(36,28,43,0.06)",
                          "rgba(36,28,43,0.75)",
                          "1px solid rgba(36,28,43,0.15)",
                        )}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            )}

            <JoinByCode
              onAsked={(title) => show(`Asked to join ${title}. The organiser decides.`, "green")}
            />

            {/* Requests waiting for organisers */}
            {(artist.requests?.length ?? 0) > 0 && (
              <section style={cardStyle} aria-labelledby="waiting-title">
                <h2 id="waiting-title" style={smallTitle}>
                  WAITING FOR ORGANISERS
                </h2>
                {artist.requests!.map((request) => (
                  <div key={request.id} style={rowStyle}>
                    <ShowLine event={request.event} />
                    <button
                      type="button"
                      onClick={() =>
                        act(
                          () => remove({ variables: { slotId: request.id } }),
                          "Request taken back",
                        )
                      }
                      style={pill(
                        "rgba(36,28,43,0.06)",
                        "rgba(36,28,43,0.75)",
                        "1px solid rgba(36,28,43,0.15)",
                      )}
                    >
                      Take Back
                    </button>
                  </div>
                ))}
              </section>
            )}

            {/* Shows they're on the lineup for */}
            <section style={cardStyle} aria-labelledby="shows-title">
              <h2 id="shows-title" style={smallTitle}>
                MY SHOWS ({artist.upcomingShows.length})
              </h2>
              {artist.upcomingShows.length === 0 ? (
                <p style={{ color: "#5d5163", fontSize: "13px", margin: 0 }}>
                  No shows yet. Accept an invite or ask to join with a code. Organising your own?
                  Add yourself from its lineup page.
                </p>
              ) : (
                artist.upcomingShows.map((event) => (
                  <div key={event.id} style={rowStyle}>
                    <ShowLine event={event} />
                  </div>
                ))
              )}
            </section>

            <button
              type="button"
              onClick={() => deleteDialog.current?.showModal()}
              style={{
                display: "block",
                margin: "10px auto 0",
                background: "none",
                border: "none",
                color: "#a83a2a",
                fontWeight: 700,
                fontSize: "12px",
                cursor: "pointer",
                padding: 8,
              }}
            >
              Delete Artist Profile
            </button>
            <dialog ref={deleteDialog} aria-labelledby="delete-artist-title" className="bf-dialog">
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <h2
                  id="delete-artist-title"
                  style={{
                    fontFamily: "'Space Mono', monospace",
                    fontWeight: 900,
                    fontSize: "1.2rem",
                    margin: 0,
                  }}
                >
                  Delete Your Artist Profile?
                </h2>
                <p style={{ color: "#241c2b", fontSize: "13px", margin: 0 }}>
                  {artist.name} comes off every lineup, and its invites and requests are dropped.
                  The organisers of your upcoming shows and your followers are told. This can&apos;t
                  be undone.
                </p>
                <div
                  style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}
                >
                  <button
                    type="button"
                    className="bf-button bf-button-outlined"
                    onClick={() => deleteDialog.current?.close()}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="bf-button bf-button-danger"
                    disabled={deleting}
                    onClick={async () => {
                      deleteDialog.current?.close();
                      await act(() => deleteProfile(), "Artist profile deleted");
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </dialog>
          </>
        )}
      </div>
    </>
  );
}
