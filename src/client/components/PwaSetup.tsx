"use client";

import { useEffect } from "react";
import { startPwa } from "@/client/pwa";

/** Registers the service worker and starts listening for the install prompt, on every page. */
export function PwaSetup() {
  useEffect(() => startPwa(), []);
  return null;
}
