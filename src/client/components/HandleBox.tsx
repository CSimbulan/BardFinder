"use client";

import { useApolloClient, useMutation } from "@apollo/client/react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { HANDLE_PROBLEM_QUERY, SET_HANDLE } from "@/client/operations";
import type { HandleKind } from "@/gql/graphql";
import { cleanHandle, handleProblem, HANDLE_MAX } from "@/lib/handles";

// "Your link": a band's, venue's or host's short link on the app's address (bard.website/maya),
// to pick or change, copy, and download as a QR code (merch table, kick drum, posters).

const CHECK_DELAY_MS = 400;

export function HandleBox({
  kind,
  id,
  current,
  intro,
  onSaved,
}: {
  kind: HandleKind;
  id?: string;
  current: string | null | undefined;
  intro: string;
  onSaved?: () => void;
}) {
  const client = useApolloClient();
  const [save, { loading }] = useMutation(SET_HANDLE, { refetchQueries: "active" });
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(current ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const host = typeof window === "undefined" ? "" : window.location.host;
  const name = cleanHandle(text);

  // As they type: the rules here, then whether it's taken.
  useEffect(() => {
    if (!editing || !name || name === current) return;
    const local = handleProblem(name);
    let live = true;
    const timer = window.setTimeout(() => {
      if (local) {
        setProblem(local);
        return;
      }
      void client
        .query({ query: HANDLE_PROBLEM_QUERY, variables: { name }, fetchPolicy: "network-only" })
        .then(({ data }) => {
          if (live) setProblem(data?.handleProblem ?? null);
        })
        .catch(() => {});
    }, CHECK_DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [client, current, editing, name]);

  useEffect(() => {
    if (!current) return;
    let live = true;
    void QRCode.toDataURL(`https://${host}/${current}`, { margin: 1, width: 480 }).then((url) => {
      if (live) setQr(url);
    });
    return () => {
      live = false;
    };
  }, [current, host]);

  const submit = async (value: string | null) => {
    setMessage(null);
    try {
      await save({ variables: { kind, id, name: value } });
      setEditing(false);
      setProblem(null);
      onSaved?.();
      setMessage(value ? "Link saved ✓" : "Link removed");
    } catch (err) {
      setProblem(errorMessage(err));
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${host}/${current}`);
      setMessage("Link copied ✓");
    } catch {
      setMessage(`${host}/${current}`);
    }
  };

  return (
    <section
      aria-label="Your link"
      style={{
        marginTop: 14,
        border: "2px solid #241c2b",
        borderRadius: "1rem",
        padding: 14,
        background: "#fbf4e3",
        color: "#241c2b",
        fontSize: "13px",
      }}
    >
      <strong style={{ display: "block", fontSize: "14px" }}>🔗 Your link</strong>
      {!editing && current ? (
        <>
          <p style={{ margin: "6px 0" }}>
            <code style={{ fontWeight: 700, fontSize: "15px" }}>
              {host}/{current}
            </code>
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="bf-button" onClick={copy}>
              Copy link
            </button>
            {qr && (
              <a
                href={qr}
                download={`${current}-qr.png`}
                className="bf-button"
                style={{ textDecoration: "none" }}
              >
                Download QR code
              </a>
            )}
            <button
              type="button"
              className="bf-button bf-button-outlined"
              onClick={() => {
                setText(current);
                setEditing(true);
              }}
            >
              Change
            </button>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: "12px", color: "#5d5163" }}>
            Changing it frees the old one, so anything already printed with it stops working.
          </p>
        </>
      ) : (
        <>
          <p style={{ margin: "4px 0 8px", fontSize: "12px", color: "#5d5163" }}>{intro}</p>
          <label style={{ display: "flex", alignItems: "center", gap: 4, fontWeight: 700 }}>
            <span style={{ whiteSpace: "nowrap" }}>{host}/</span>
            <input
              value={text}
              maxLength={HANDLE_MAX + 5}
              onChange={(e) => {
                setText(e.target.value);
                setProblem(null);
              }}
              placeholder="yourname"
              aria-label="Link name"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              style={{
                flex: 1,
                minWidth: 0,
                padding: "8px 10px",
                borderRadius: "0.6rem",
                border: "2px solid #241c2b",
                background: "#fff",
                fontFamily: "inherit",
              }}
            />
          </label>
          {problem ? (
            <p role="alert" style={{ margin: "6px 0 0", color: "#a83a2a", fontSize: "12px" }}>
              {problem}
            </p>
          ) : (
            name &&
            name !== current && (
              <p style={{ margin: "6px 0 0", color: "#2f7048", fontSize: "12px" }}>
                {host}/{name} is free
              </p>
            )
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="bf-button bf-button-primary"
              disabled={loading || !name || !!problem}
              onClick={() => submit(name)}
            >
              Save link
            </button>
            {current && (
              <>
                <button type="button" className="bf-button" onClick={() => setEditing(false)}>
                  Keep {current}
                </button>
                <button
                  type="button"
                  className="bf-button bf-button-outlined"
                  disabled={loading}
                  onClick={() => submit(null)}
                >
                  Remove link
                </button>
              </>
            )}
          </div>
        </>
      )}
      {message && (
        <p role="status" style={{ margin: "8px 0 0", fontSize: "12px", color: "#2f7048" }}>
          {message}
        </p>
      )}
    </section>
  );
}
