/**
 * Instant loading UI for every route under (main) — shown immediately on
 * navigation while the destination page's chunk/stream arrives.
 */
export default function Loading() {
  return (
    <div
      className="flex-1 flex flex-col items-center justify-center gap-4 py-24"
      role="status"
      aria-live="polite"
    >
      <div className="w-9 h-9 border-[3px] border-primary border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-gray-500">Loading…</p>
    </div>
  );
}
