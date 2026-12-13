"use client";

import { useQuery } from "@apollo/client/react";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/client/components/PageHeader";
import { ADMIN_RECORD_QUERY } from "@/client/operations";
import { type AdminKind, adminPath, isAdminKind } from "@/lib/admin";
import { useToast } from "@/client/components/Toast";
import { AdminActions, AdminLog } from "./AdminActions";
import { AdminFlag, AdminHitRow } from "./AdminSearch";

// One venue, show, player or band for admins and helpers: its facts, linked to the pages they
// mention, the fix-it buttons, lists of what's attached to it, and the admin log.

const KIND_LABEL: Record<AdminKind, string> = {
  venue: "Venue",
  show: "Show",
  player: "Player",
  band: "Band",
};

export function AdminRecordScreen({
  kind,
  id,
  owner,
}: {
  kind: AdminKind;
  id: string;
  /** An admin (owner); false for helpers. */
  owner: boolean;
}) {
  const { show, toast } = useToast(3000);
  const { data, loading, error, refetch } = useQuery(ADMIN_RECORD_QUERY, {
    variables: { kind, id },
    fetchPolicy: "cache-and-network",
  });
  const record = data?.adminRecord;

  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 760, margin: "0 auto" }}>
      {toast}
      <PageHeader
        title={record?.title ?? KIND_LABEL[kind]}
        subtitle={`Admin · ${KIND_LABEL[kind]}`}
      />
      <div style={{ padding: "1rem" }}>
        {loading && !data && <p style={{ fontWeight: 700 }}>Loading…</p>}
        {error && <p style={{ fontWeight: 700 }}>Couldn’t load this. Try again.</p>}
        {data && !record && (
          <p style={{ fontWeight: 700 }}>
            This {KIND_LABEL[kind].toLowerCase()} doesn’t exist any more.{" "}
            <Link href="/admin">Back to Admin</Link>
          </p>
        )}

        {record && (
          <>
            <section className="h-stk" style={{ padding: "12px 14px", marginBottom: 14 }}>
              <p style={{ margin: 0, color: "#5d5163", fontSize: 13 }}>{record.subtitle}</p>
              {record.flags.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                  {record.flags.map((f) => (
                    <AdminFlag key={f} flag={f} />
                  ))}
                </div>
              )}
              {record.publicPath && (
                <Link
                  href={record.publicPath}
                  className="h-chip"
                  style={{ marginTop: 10, gap: 6, textDecoration: "none" }}
                >
                  <ExternalLink size={14} aria-hidden /> Open its page in the app
                </Link>
              )}
            </section>

            <section className="h-stk" style={{ padding: "4px 14px", marginBottom: 14 }}>
              <dl style={{ margin: 0 }}>
                {record.facts.map((f) => (
                  <div
                    key={f.label}
                    style={{
                      display: "flex",
                      gap: 12,
                      padding: "9px 0",
                      borderTop: "1px solid #241c2b22",
                    }}
                  >
                    <dt style={{ width: "42%", flexShrink: 0, color: "#5d5163", fontSize: 13 }}>
                      {f.label}
                    </dt>
                    <dd
                      style={{ margin: 0, fontWeight: 700, fontSize: 14, wordBreak: "break-word" }}
                    >
                      {f.link && isAdminKind(f.link.kind) ? (
                        <Link href={adminPath(f.link.kind, f.link.id)}>{f.value}</Link>
                      ) : (
                        f.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <AdminActions
              key={record.id}
              record={record}
              kind={kind}
              owner={owner}
              onDone={(message) => {
                show(message);
                void refetch();
              }}
            />

            {record.lists.map((list) => (
              <section key={list.title} style={{ marginBottom: 14 }}>
                <h2 className="h-lbl" style={{ margin: "0 2px 8px" }}>
                  {list.title}
                </h2>
                <div className="h-stk" style={{ padding: "4px 12px" }}>
                  {list.items.length === 0 ? (
                    <p style={{ margin: "8px 0", color: "#5d5163" }}>{list.empty}</p>
                  ) : (
                    list.items.map((hit) => <AdminHitRow key={hit.id} hit={hit} />)
                  )}
                </div>
              </section>
            ))}

            <AdminLog log={record.log} />
          </>
        )}
      </div>
    </div>
  );
}
