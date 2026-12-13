import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <div className="inline-flex px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)] text-xs font-bold">
        404 • Intelligence Dispatch Not Found
      </div>
      <h1 className="text-2xl font-bold text-[var(--text-primary)]">
        This NCR Realty article or route could not be found
      </h1>
      <p className="text-sm text-[var(--text-secondary)]">
        Return to the main Delhi NCR dashboard or browse the Historical Archive
        to locate the story you are looking for.
      </p>
      <div className="pt-2 flex items-center justify-center gap-3">
        <Link
          href="/"
          className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold"
        >
          Go to Dashboard
        </Link>
        <Link
          href="/archive"
          className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-semibold"
        >
          Browse Archive
        </Link>
      </div>
    </div>
  );
}
