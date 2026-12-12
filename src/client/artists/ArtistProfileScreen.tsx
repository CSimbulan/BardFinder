"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useRef } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { PageHeader } from "@/client/components/PageHeader";
import { useToast } from "@/client/components/Toast";
import { EventCardSkeleton, useRsvp } from "@/client/events/shared";
import {
  ARTIST_PROFILE_QUERY,
  FOLLOWED_ARTISTS_QUERY,
  FOLLOW_ARTIST,
  ME_QUERY,
  SET_ARTIST_HIDDEN,
  UNFOLLOW_ARTIST,
} from "@/client/operations";
import { ErrorNote } from "@/client/venues/form-ui";
import { torontoDay } from "@/lib/toronto-time";
import { ArtistInfo } from "./ArtistInfo";
import { ArtistHeader, ArtistShows, cardStyle } from "./parts";

// An artist profile's public page: the header card with bio and music links, and the shows
// they're on the lineup for. Players can Follow+ it to hear when it plays or hosts a show. Its
// owner gets Edit Profile; admins can hide it.

export function ArtistProfileScreen({ id }: { id: string }) {
  const { data, loading } = useQuery(ARTIST_PROFILE_QUERY, { variables: { id } });
  const { data: meData } = useQuery(ME_QUERY);
  const { show, toast } = useToast();
  const toggleRsvp = useRsvp((message) => show(message, "red"));
  const [setHidden, { loading: hiding }] = useMutation(SET_ARTIST_HIDDEN, {
    refetchQueries: [ARTIST_PROFILE_QUERY],
  });
  const following = { refetchQueries: [FOLLOWED_ARTISTS_QUERY] };
  const [follow, { loading: followBusy }] = useMutation(FOLLOW_ARTIST, following);
  const [unfollow, { loading: unfollowBusy }] = useMutation(UNFOLLOW_ARTIST, following);
  const hideDialog = useRef<HTMLDialogElement>(null);
  const artist = data?.artistProfile;
  const isAdmin = meData?.me?.isAdmin ?? false;

  const changeHidden = async (hidden: boolean) => {
    hideDialog.current?.close();
    try {
      await setHidden({ variables: { id, hidden } });
      show(hidden ? "Artist hidden" : "Artist is back", "green");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  const toggleFollow = async () => {
    if (!artist) return;
    try {
      if (artist.followedByMe) {
        await unfollow({ variables: { id } });
        show(`You unfollowed ${artist.name}`, "green");
      } else {
        await follow({ variables: { id } });
        show(`Following ${artist.name}. You'll hear when they play.`, "green");
      }
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  return (
    <>
      <PageHeader title="Artist" />
      <div style={{ padding: "1rem 1rem 6rem", maxWidth: 600, margin: "0 auto" }}>
        {toast}
        {loading && !data && <EventCardSkeleton />}

        {data && !artist && (
          <div style={{ ...cardStyle, textAlign: "center", padding: "2rem" }}>
            <p style={{ color: "#241c2b", fontWeight: 700, margin: "0 0 12px" }}>
              This artist page isn&apos;t here.
            </p>
            <Link href="/discover" style={{ color: "#2f6584", fontWeight: 700 }}>
              Find shows on Discover
            </Link>
          </div>
        )}

        {artist && (
          <>
            {artist.hidden && (
              <ErrorNote>
                An admin took this profile down. Only {artist.mine ? "you" : "its owner"} and admins
                can see it.
              </ErrorNote>
            )}
            <ArtistHeader
              artistName={artist.name}
              genre={artist.genre}
              bio={artist.bio}
              links={artist.links}
            >
              {!artist.hidden && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  {!artist.mine &&
                    (meData?.me ? (
                      <button
                        type="button"
                        className="h-chip"
                        aria-pressed={artist.followedByMe}
                        disabled={followBusy || unfollowBusy}
                        onClick={toggleFollow}
                        style={{
                          height: 36,
                          padding: "0 16px",
                          background: artist.followedByMe ? "#a6d9b9" : "#f2d184",
                          cursor: "pointer",
                        }}
                      >
                        {artist.followedByMe ? "✓ Following" : "Follow +"}
                      </button>
                    ) : (
                      <Link
                        href={`/signin?next=/artists/${id}`}
                        className="h-chip"
                        style={{ height: 36, padding: "0 16px", background: "#f2d184" }}
                      >
                        Follow +
                      </Link>
                    ))}
                </div>
              )}
              {(artist.mine || isAdmin) && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {artist.mine && (
                    <Link
                      href="/profile/artist"
                      style={{
                        padding: "7px 14px",
                        borderRadius: 999,
                        background: "#fbf4e3",
                        border: "2px solid #241c2b",
                        color: "#241c2b",
                        fontWeight: 700,
                        fontSize: "12px",
                        textDecoration: "none",
                      }}
                    >
                      Edit Profile
                    </Link>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={hiding}
                      onClick={() =>
                        artist.hidden ? changeHidden(false) : hideDialog.current?.showModal()
                      }
                      style={{
                        padding: "7px 14px",
                        borderRadius: 999,
                        background: "rgba(242,178,166,0.08)",
                        border: "2px solid #241c2b",
                        color: "#a83a2a",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      🛡️ {artist.hidden ? "Put Back" : "Hide Artist"}
                    </button>
                  )}
                </div>
              )}
            </ArtistHeader>

            {!artist.hidden && (
              <ArtistInfo
                next={artist.upcomingShows[0]}
                upcomingCount={artist.upcomingShows.length}
                pastShowCount={artist.pastShowCount}
                followerCount={artist.followerCount}
                venuesPlayed={artist.venuesPlayed}
                today={torontoDay()}
              />
            )}

            <ArtistShows
              upcoming={artist.upcomingShows}
              past={artist.pastShows}
              today={torontoDay()}
              toggleRsvp={toggleRsvp}
            />
            {artist.upcomingShows.length === 0 && artist.pastShows.length === 0 && (
              <div style={{ ...cardStyle, textAlign: "center", padding: "2rem" }}>
                <p style={{ color: "#5d5163", fontWeight: 700, margin: 0 }}>
                  Not on any lineups yet
                </p>
              </div>
            )}

            <dialog ref={hideDialog} aria-labelledby="hide-artist-title" className="bf-dialog">
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <h2
                  id="hide-artist-title"
                  style={{
                    fontFamily: "'Space Mono', monospace",
                    fontWeight: 900,
                    fontSize: "1.2rem",
                    margin: 0,
                  }}
                >
                  Hide This Artist?
                </h2>
                <p style={{ color: "#241c2b", fontSize: "13px", margin: 0 }}>
                  It comes off searches and lineups, and only its owner and admins can open this
                  page. Its followers and the organisers of its upcoming shows are told. You can put
                  it back from the admin page.
                </p>
                <div
                  style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}
                >
                  <button
                    type="button"
                    className="bf-button bf-button-outlined"
                    onClick={() => hideDialog.current?.close()}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="bf-button bf-button-danger"
                    onClick={() => changeHidden(true)}
                  >
                    Hide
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
