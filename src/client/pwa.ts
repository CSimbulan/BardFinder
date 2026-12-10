"use client";

import { useSyncExternalStore } from "react";

// Installing BardFinder on a phone's home screen (it's a web app: no app store). The service
// worker (public/sw.js) only shows an offline page when a page can't load; it caches nothing
// else. Chrome and Edge offer an install prompt, which we hold on to so Settings can show an
// Install App button; iPhone and iPad have no prompt, so Settings explains Share → Add to Home
// Screen instead.

/** Chrome's install prompt event (not in TypeScript's DOM types). */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type InstallState =
  /** Opened from the home screen already. */
  | "installed"
  /** The browser offered to install: Install App can show its prompt. */
  | "prompt"
  /** iPhone or iPad Safari: Share → Add to Home Screen. */
  | "ios"
  /** Anything else: the browser's own menu, if it can. */
  | "manual";

let promptEvent: InstallPromptEvent | null = null;
let installedNow = false;
let started = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Registers the service worker and listens for the install prompt. Runs once per page load. */
export function startPwa() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    // Keep it for the Install App button rather than letting the browser show its own banner.
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    installedNow = true;
    notify();
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Without it the app still works; only the offline page is missing.
    });
  }
}

function standalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari's own flag for home-screen apps.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  // iPadOS reports itself as a Mac, but with touch.
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function installState(): InstallState {
  if (installedNow || standalone()) return "installed";
  if (promptEvent) return "prompt";
  return isIos() ? "ios" : "manual";
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** Where installing stands on this device, kept up to date. The server render says "manual". */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, installState, () => "manual");
}

/** Shows the browser's install prompt (only when the state is "prompt"). True if they accepted. */
export async function promptInstall(): Promise<boolean> {
  const event = promptEvent;
  if (!event) return false;
  promptEvent = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  notify();
  return outcome === "accepted";
}
