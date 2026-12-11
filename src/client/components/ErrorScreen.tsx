"use client";

// The old app's crash screen (its ErrorBoundary). Shared by error.tsx and global-error.tsx.
// The error's message isn't shown: in production Next replaces it with a generic one anyway.
export function ErrorScreen({ retry }: { retry: () => void }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #fbf4e3 0%, #fbf4e3 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        textAlign: "center",
      }}
    >
      <div style={{ maxWidth: 400 }}>
        <div style={{ fontSize: "4rem", marginBottom: 12 }}>💥</div>
        <h1
          style={{
            fontFamily: "'Space Mono', monospace",
            fontWeight: 900,
            color: "#241c2b",
            fontSize: "1.6rem",
            margin: "0 0 8px",
          }}
        >
          Something went wrong
        </h1>
        <p
          style={{
            color: "#5d5163",
            fontSize: "14px",
            marginBottom: 28,
            lineHeight: 1.6,
          }}
        >
          The app hit an unexpected error. This has been noted and we&apos;ll fix it soon.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            type="button"
            onClick={() => {
              // A full page load on purpose: it resets whatever state crashed the app.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/";
            }}
            style={{
              padding: "13px",
              background: "linear-gradient(135deg,#9cc6e6,#b9a6e3)",
              border: "none",
              borderRadius: 999,
              color: "#241c2b",
              fontWeight: 800,
              fontSize: "15px",
              cursor: "pointer",
              fontFamily: "'Space Mono', monospace",
            }}
          >
            🔄 Reload App
          </button>
          <button
            type="button"
            onClick={retry}
            style={{
              padding: "13px",
              background: "rgba(36,28,43,0.05)",
              border: "1px solid rgba(36,28,43,0.1)",
              borderRadius: 999,
              color: "#241c2b",
              fontWeight: 700,
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            ← Try Again
          </button>
        </div>
      </div>
    </div>
  );
}
