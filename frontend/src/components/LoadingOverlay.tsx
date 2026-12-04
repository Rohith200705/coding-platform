"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useLoading } from "@/lib/loadingStore";

/**
 * Full-screen loading overlay driven by the global loading store.
 * Mounted once in (main)/layout.tsx; trigger it with showLoading()/hideLoading().
 *
 * - progress = number  -> determinate bar with percentage (page loads)
 * - progress = null    -> indeterminate animated bar (button actions)
 */
export function LoadingOverlay() {
  const { active, label, progress } = useLoading();
  const pct = progress === null ? null : Math.min(100, Math.max(0, Math.round(progress)));

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="loading-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-[2px]"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <motion.div
            initial={{ scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            className="w-[min(88vw,340px)] rounded-2xl bg-white shadow-2xl border border-gray-100 px-6 py-6 flex flex-col items-center gap-4"
          >
            <Loader2 className="w-7 h-7 animate-spin text-primary" aria-hidden="true" />
            <p className="text-sm font-medium text-gray-700 text-center leading-snug">{label}</p>

            <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden" aria-hidden="true">
              {pct === null ? (
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-primary/60 to-primary"
                  initial={{ width: "5%" }}
                  animate={{ width: ["5%", "75%", "95%"] }}
                  transition={{ duration: 1.4, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
                />
              ) : (
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-primary/60 to-primary"
                  initial={{ width: "0%" }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              )}
            </div>

            <p className="text-[11px] text-gray-400 tabular-nums">
              {pct === null ? "Working…" : `${pct}%`}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
