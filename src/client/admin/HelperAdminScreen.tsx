"use client";

import { PageHeader } from "@/client/components/PageHeader";
import { AdminSearch } from "./AdminSearch";

// What helpers see at /admin: the search, and what they can do. The queues are for admins.

export function HelperAdminScreen() {
  return (
    <div className="page-enter" style={{ paddingBottom: "6rem", maxWidth: 760, margin: "0 auto" }}>
      <PageHeader title="Admin" subtitle="Helper tools" />
      <div style={{ padding: "1rem" }}>
        <AdminSearch />
        <section className="h-stk" style={{ padding: "12px 14px" }}>
          <h2 className="h-lbl" style={{ margin: "0 0 6px" }}>
            As a helper you can
          </h2>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, fontSize: 14 }}>
            <li>Look up any venue, show, player or band.</li>
            <li>Flag something for an admin to look at.</li>
            <li>Hide spam or something harmful right away (a few a day). An admin checks it.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
