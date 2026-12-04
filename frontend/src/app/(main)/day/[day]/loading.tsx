/**
 * Instant loading UI when navigating between challenge days (dynamic route —
 * the route Next recommends a loading file for).
 */
export default function DayLoading() {
  return (
    <div
      className="flex-1 flex flex-col items-center justify-center gap-4 py-24"
      role="status"
      aria-live="polite"
    >
      <div className="w-9 h-9 border-[3px] border-primary border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-gray-500">Loading challenge…</p>
    </div>
  );
}
