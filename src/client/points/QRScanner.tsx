"use client";

import jsQR from "jsqr";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// The camera screen for scanning a venue's QR code, carried over from the old map. New: a
// "Use My Location Instead" button for venues without a printed code yet, and the server's answer
// shown here (with Try Again) instead of silently closing.

export function QRScanner({
  onScan,
  onClose,
  onUseLocation,
  busy,
  error,
  onRetry,
}: {
  /** Called once with the text of the first QR code seen. */
  onScan: (text: string) => void;
  onClose: () => void;
  onUseLocation?: () => void;
  /** Checking in: the buttons wait. */
  busy: boolean;
  /** Why the last try failed; scanning pauses until Try Again. */
  error: string | null;
  onRetry: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  // Scanning stops on a result and while an error shows; Try Again starts it again.
  const paused = busy || error !== null;
  const pausedRef = useRef(paused);
  const onScanRef = useRef(onScan);
  useEffect(() => {
    pausedRef.current = paused;
    onScanRef.current = onScan;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;

    const scanLoop = () => {
      if (stopped) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && !pausedRef.current && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.height = video.videoHeight;
        canvas.width = video.videoWidth;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(image.data, image.width, image.height);
          if (code) {
            pausedRef.current = true;
            onScanRef.current(code.data);
          }
        }
      }
      frame = requestAnimationFrame(scanLoop);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          scanLoop();
        }
      } catch {
        setCameraError("Camera access denied. Please allow camera permissions.");
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Escape closes, as the X does.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan Venue QR Code"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.92)",
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <div style={{ position: "relative", width: "100%", maxWidth: 360 }}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            position: "absolute",
            top: -48,
            right: 0,
            background: "rgba(255,255,255,0.1)",
            border: "none",
            borderRadius: "50%",
            width: 40,
            height: 40,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "white",
          }}
        >
          <X size={20} />
        </button>

        <h2
          style={{
            color: "white",
            textAlign: "center",
            fontWeight: 700,
            fontSize: "1.1rem",
            margin: "0 0 16px",
          }}
        >
          📷 Scan Venue QR Code
        </h2>

        {cameraError ? (
          <div
            role="alert"
            style={{
              background: "#fee2e2",
              borderRadius: 12,
              padding: 16,
              textAlign: "center",
              color: "#991b1b",
            }}
          >
            {cameraError}
          </div>
        ) : (
          <div
            style={{
              position: "relative",
              borderRadius: 16,
              overflow: "hidden",
              border: "3px solid #22d3ee",
              background: "#000",
              minHeight: 200,
            }}
          >
            <video ref={videoRef} style={{ width: "100%", display: "block" }} playsInline muted />
            {/* Scanning overlay corners */}
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              {(
                [
                  ["top", "left"],
                  ["top", "right"],
                  ["bottom", "left"],
                  ["bottom", "right"],
                ] as const
              ).map(([v, h]) => (
                <div
                  key={`${v}-${h}`}
                  style={{
                    position: "absolute",
                    [v]: 12,
                    [h]: 12,
                    width: 32,
                    height: 32,
                    borderTop: v === "top" ? "3px solid #22d3ee" : "none",
                    borderBottom: v === "bottom" ? "3px solid #22d3ee" : "none",
                    borderLeft: h === "left" ? "3px solid #22d3ee" : "none",
                    borderRight: h === "right" ? "3px solid #22d3ee" : "none",
                  }}
                />
              ))}
              {/* Scan line */}
              {!paused && (
                <div
                  className="bf-scan-line"
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: 0,
                    right: 0,
                    height: 2,
                    background: "rgba(34,211,238,0.7)",
                  }}
                />
              )}
            </div>
          </div>
        )}

        {(error || busy) && (
          <div
            role={error ? "alert" : "status"}
            style={{
              marginTop: 12,
              background: error ? "#fee2e2" : "rgba(34,211,238,0.1)",
              border: error ? "none" : "1px solid rgba(34,211,238,0.3)",
              borderRadius: 12,
              padding: 12,
              textAlign: "center",
              color: error ? "#991b1b" : "#22d3ee",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            {error ?? "Checking in..."}
            {error && !cameraError && (
              <button
                type="button"
                onClick={onRetry}
                style={{
                  display: "block",
                  margin: "8px auto 0",
                  background: "#991b1b",
                  border: "none",
                  borderRadius: 999,
                  padding: "6px 16px",
                  color: "white",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Try Again
              </button>
            )}
          </div>
        )}

        <p
          style={{
            color: "rgba(255,255,255,0.6)",
            textAlign: "center",
            fontSize: "12px",
            marginTop: 12,
          }}
        >
          Point your camera at the venue&apos;s QR code to check in while the show is on
        </p>

        {onUseLocation && (
          <button
            type="button"
            onClick={onUseLocation}
            disabled={busy}
            style={{
              width: "100%",
              marginTop: 8,
              padding: "12px",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(34,211,238,0.3)",
              borderRadius: "1rem",
              color: "#22d3ee",
              fontWeight: 700,
              fontSize: "13px",
              cursor: busy ? "default" : "pointer",
              opacity: busy ? 0.6 : 1,
            }}
          >
            📍 Use My Location Instead
          </button>
        )}
      </div>
      <canvas ref={canvasRef} style={{ display: "none" }} />
    </div>
  );
}
