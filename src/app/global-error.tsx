"use client";

/** Shown only when the page frame itself fails, so it cannot use any other component. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "Verdana, sans-serif", background: "#e9ecea", color: "#17191d", padding: "4rem 1rem", textAlign: "center" }}>
        <h1>Something went wrong on our side</h1>
        <p>Your data is safe. Try again in a minute.</p>
        <button type="button" onClick={reset} style={{ font: "inherit", padding: "0.75rem 1.25rem" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
