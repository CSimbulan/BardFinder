"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { ADMIN_DASHBOARD_QUERY } from "@/client/operations";

// Top of the admin page for admins: what's waiting (tap to open that tab), this week's numbers,
// the clean-up queue, what each helper did today, and the latest admin actions.

type Tile = { label: string; value: number; path?: string | null };

const tabOf = (path?: string | null) => path?.match(/^\/admin\?tab=(\w+)$/)?.[1] ?? null;

function Tiles({
  title,
  tiles,
  onTab,
}: {
  title: string;
  tiles: Tile[];
  onTab?: (tab: string) => void;
}) {
  return (
    <section style={{ marginBottom: 14 }}>
      <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
        {title}
      </h2>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
          gap: 8,
        }}
      >
        {tiles.map((t) => {
          const tab = tabOf(t.path);
          const body = (
            <>
              <span style={{ fontSize: 22, fontWeight: 900 }}>{t.value}</span>
              <span style={{ fontSize: 12, fontWeight: 700 }}>{t.label}</span>
            </>
          );
          const style = {
            display: "grid",
            gap: 2,
            padding: "10px 12px",
            textAlign: "left" as const,
            color: "#241c2b",
            opacity: t.value === 0 ? 0.55 : 1,
          };
          if (tab && onTab) {
            return (
              <button
                key={t.label}
                type="button"
                className="h-stk"
                onClick={() => onTab(tab)}
                style={{ ...style, cursor: "pointer", font: "inherit" }}
              >
                {body}
              </button>
            );
          }
          if (t.path && !tab) {
            return (
              <Link key={t.label} href={t.path} className="h-stk" style={style}>
                {body}
              </Link>
            );
          }
          return (
            <div key={t.label} className="h-stk" style={style}>
              {body}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function AdminDashboard({ onTab }: { onTab: (tab: string) => void }) {
  const { data } = useQuery(ADMIN_DASHBOARD_QUERY, { fetchPolicy: "cache-and-network" });
  const d = data?.adminDashboard;
  if (!d) return null;
  return (
    <div>
      <Tiles title="Waiting for you" tiles={d.waiting} onTab={onTab} />
      <Tiles title="This week" tiles={d.week} />
      <Tiles title="Clean-up" tiles={d.cleanup} />

      {d.helpers.length > 0 && (
        <section style={{ marginBottom: 14 }}>
          <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
            Helpers, last 24 hours
          </h2>
          <div className="h-stk" style={{ padding: "4px 12px" }}>
            {d.helpers.map((h) => (
              <p
                key={h.id}
                style={{ margin: 0, padding: "8px 0", borderTop: "1px solid #241c2b22" }}
              >
                <Link href={`/admin/player/${encodeURIComponent(h.id)}`}>
                  <strong>{h.name}</strong>
                </Link>{" "}
                · hid {h.hides}, flagged {h.flags}
              </p>
            ))}
          </div>
        </section>
      )}

      <section style={{ marginBottom: 16 }}>
        <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
          Latest admin actions
        </h2>
        <div className="h-stk" style={{ padding: "4px 12px" }}>
          {d.recent.length === 0 && (
            <p style={{ margin: "8px 0", color: "#5d5163" }}>Nothing yet.</p>
          )}
          {d.recent.map((r) => (
            <div key={r.id} style={{ padding: "8px 0", borderTop: "1px solid #241c2b22" }}>
              <p style={{ margin: 0, fontWeight: 700 }}>
                {r.action} · <Link href={r.path}>{r.what}</Link>
              </p>
              <p style={{ margin: "2px 0", fontSize: 13 }}>{r.reason}</p>
              <p style={{ margin: 0, fontSize: 12, color: "#5d5163" }}>
                {r.by} · {new Date(r.at).toLocaleString("en-CA")}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
