"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useState } from "react";
import { ADMIN_OPEN_FLAGS_QUERY, ADMIN_RESOLVE_FLAG_MUTATION } from "@/client/operations";
import { inputStyle } from "@/client/venues/form-ui";

// Admin page: flags from helpers waiting for an admin. Hidden when there are none.

export function OpenFlags() {
  const { data, refetch } = useQuery(ADMIN_OPEN_FLAGS_QUERY, { fetchPolicy: "cache-and-network" });
  const [resolve, { loading }] = useMutation(ADMIN_RESOLVE_FLAG_MUTATION);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const flags = data?.adminOpenFlags ?? [];
  if (!flags.length) return null;

  const done = async (id: string) => {
    setProblem(null);
    try {
      await resolve({ variables: { id, note: notes[id] ?? "" } });
      await refetch();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "That didn't work");
    }
  };

  return (
    <section style={{ marginBottom: 16 }}>
      <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
        Flagged for you ({flags.length})
      </h2>
      <div className="h-stk" style={{ padding: "4px 12px" }}>
        {flags.map((f) => (
          <div key={f.id} style={{ padding: "10px 0", borderTop: "1px solid #241c2b22" }}>
            <p style={{ margin: 0, fontWeight: 700 }}>{f.reason}</p>
            <p style={{ margin: "2px 0 8px", fontSize: 12, color: "#5d5163" }}>
              {f.by} · {new Date(f.at).toLocaleString("en-CA")} · <Link href={f.path}>Open it</Link>
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                aria-label="What you did"
                value={notes[f.id] ?? ""}
                onChange={(e) => setNotes({ ...notes, [f.id]: e.target.value })}
                placeholder="What you did"
                style={{ ...inputStyle, padding: "8px 12px" }}
              />
              <button
                type="button"
                className="h-btn"
                disabled={loading}
                onClick={() => void done(f.id)}
                style={{ whiteSpace: "nowrap", minHeight: 40 }}
              >
                Done
              </button>
            </div>
          </div>
        ))}
        {problem && <p style={{ color: "#a8436b", fontWeight: 700 }}>{problem}</p>}
      </div>
    </section>
  );
}
