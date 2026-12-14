"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body
        style={{
          background: "#111417",
          color: "#f3f6f7",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          fontFamily: "sans-serif",
          gap: "1rem",
          padding: "2rem",
        }}
      >
        <h2 style={{ margin: 0 }}>Something went wrong</h2>
        <button
          type="button"
          onClick={reset}
          style={{
            padding: "0.85rem 1.25rem",
            borderRadius: "7px",
            border: "none",
            background: "#cefa58",
            color: "#111417",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
