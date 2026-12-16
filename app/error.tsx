"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="min-w-0 rounded-2xl border border-line bg-panel p-5 shadow-xs m-10">
      <h2 className="text-lg font-semibold tracking-tight">
        Unable to open your workspace
      </h2>
      <p className="text-muted">Check your connection and the CRM server.</p>
      <button
        type="button"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition duration-200 active:scale-[.98] disabled:cursor-default disabled:opacity-55 bg-primary-hover px-4 py-2.5 text-white hover:brightness-110 dark:bg-primary dark:text-sidebar"
        onClick={reset}
      >
        Try again
      </button>
    </main>
  );
}
