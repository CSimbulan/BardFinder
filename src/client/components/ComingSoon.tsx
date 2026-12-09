"use client";

import Link from "next/link";
import { PageHeader } from "./PageHeader";

/** Stands in for a page that hasn't been rebuilt yet: the nav keeps its old shape meanwhile. */
export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="page-enter" style={{ maxWidth: 700, margin: "0 auto" }}>
      <PageHeader title={title} />
      <div style={{ padding: "3rem 1.25rem", display: "flex", justifyContent: "center" }}>
        <div
          style={{
            maxWidth: 380,
            width: "100%",
            textAlign: "center",
            background: "rgba(10,10,30,0.9)",
            border: "1px solid rgba(34,211,238,0.2)",
            borderRadius: "1.5rem",
            padding: "2rem 1.5rem",
          }}
        >
          <div style={{ fontSize: "2.5rem", marginBottom: 12 }}>🚧</div>
          <h2
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              fontSize: "1.3rem",
              margin: "0 0 8px",
            }}
          >
            Coming Back Soon
          </h2>
          <p
            style={{
              color: "rgba(255,255,255,0.55)",
              fontSize: "14px",
              lineHeight: 1.6,
              margin: "0 0 20px",
            }}
          >
            This page is being rebuilt and will be back soon. In the meantime, the map is ready to
            explore.
          </p>
          <Link
            href="/"
            style={{
              display: "block",
              padding: "13px",
              background: "linear-gradient(135deg,#a855f7,#6366f1)",
              borderRadius: "1rem",
              color: "white",
              fontWeight: 800,
              fontSize: "14px",
              fontFamily: "Poppins,sans-serif",
              textDecoration: "none",
            }}
          >
            🗺️ Back to Map
          </Link>
        </div>
      </div>
    </div>
  );
}
