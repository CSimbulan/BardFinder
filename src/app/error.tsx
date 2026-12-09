"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/client/components/ErrorScreen";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("App crashed:", error);
  }, [error]);
  return <ErrorScreen retry={retry} />;
}
