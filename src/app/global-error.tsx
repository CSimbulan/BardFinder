"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/client/components/ErrorScreen";

/** When the root layout itself fails. It replaces the layout, so it brings its own <html>. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("App crashed:", error);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "Space Mono, monospace" }}>
        <ErrorScreen retry={retry} />
      </body>
    </html>
  );
}
