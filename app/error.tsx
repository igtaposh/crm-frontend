"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="min-w-0 panel p-5 shadow-xs m-10">
      <h2 className="text-lg font-semibold tracking-tight">
        Unable to open your workspace
      </h2>
      <p className="text-muted">Check your connection and the CRM server.</p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={reset}
      >
        Try again
      </button>
    </main>
  );
}
