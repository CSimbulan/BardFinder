"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

// The old app's toast: a short message that slides in at the top and goes away by itself. Kept
// in a live region so screen readers read it out.

/** The old app's toast colours: cyan (store, character), green, blue (info) and red (errors). */
const BACKGROUNDS = {
  cyan: "linear-gradient(135deg,#22d3ee,#3b82f6)",
  green: "linear-gradient(135deg,#22c55e,#16a34a)",
  blue: "linear-gradient(135deg,#3b82f6,#1d4ed8)",
  red: "linear-gradient(135deg,#ef4444,#dc2626)",
} as const;

export type ToastTone = keyof typeof BACKGROUNDS;

/** `show(message, tone)` and the element to render somewhere on the page. */
export function useToast(duration = 2500): {
  show: (message: string, tone?: ToastTone) => void;
  toast: ReactNode;
} {
  const [current, setCurrent] = useState<{ message: string; tone: ToastTone } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback(
    (message: string, tone: ToastTone = "cyan") => {
      clearTimeout(timer.current);
      setCurrent({ message, tone });
      timer.current = setTimeout(() => setCurrent(null), duration);
    },
    [duration],
  );
  useEffect(() => () => clearTimeout(timer.current), []);

  const toast = (
    <div role="status" aria-live="polite">
      {current && (
        <div className="toast" style={{ background: BACKGROUNDS[current.tone], color: "white" }}>
          {current.message}
        </div>
      )}
    </div>
  );
  return { show, toast };
}
