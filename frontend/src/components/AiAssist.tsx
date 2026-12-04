"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Lightbulb, Loader2, XCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { aiApi } from "@/lib/api";
import { showLoading, hideLoading } from "@/lib/loadingStore";
import type { TestResult } from "@/types";

const HINT_LABELS: Record<number, { title: string; sub: string }> = {
  1: { title: "Hint 1", sub: "General approach" },
  2: { title: "Hint 2", sub: "What's off track" },
  3: { title: "Hint 3", sub: "Algorithm steps" },
};

interface AiHintPanelProps {
  challengeId: string;
  language: string;
  code: string;
}

/**
 * Progressive hints: three escalating levels so the learner controls how much
 * help they take. The backend prompt forbids returning a full solution.
 */
export function AiHintPanel({ challengeId, language, code }: AiHintPanelProps) {
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchHint = useCallback(
    async (nextLevel: 1 | 2 | 3) => {
      setLoading(true);
      setError(null);
      setLevel(nextLevel);
      showLoading("AI is thinking…", null);
      try {
        const res = await aiApi.hint({ challengeId, language, code, level: nextLevel });
        setHint(res.hint);
      } catch (err) {
        setHint(null);
        setError(err instanceof Error ? err.message : "Could not get a hint.");
      } finally {
        hideLoading();
        setLoading(false);
      }
    },
    [challengeId, language, code]
  );

  return (
    <Card variant="default" padding="md">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between group"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <Sparkles className="w-4 h-4 text-violet-500" />
          Ask AI for a hint
        </span>
        <span className="text-xs text-gray-400 group-hover:text-gray-600 transition-colors">
          {open ? "Hide" : "Show"}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="pt-4 space-y-3">
              <p className="text-[11px] text-gray-500">
                Choose how much help you want. Each level reveals a little more.
              </p>

              <div className="flex gap-2">
                {([1, 2, 3] as const).map((lv) => (
                  <button
                    key={lv}
                    onClick={() => fetchHint(lv)}
                    disabled={loading}
                    className={cn(
                      "flex-1 rounded-lg border px-2 py-2 text-center transition-all disabled:opacity-50",
                      level === lv
                        ? "border-violet-400 bg-violet-50 text-violet-700"
                        : "border-gray-200 bg-white text-gray-600 hover:border-violet-300 hover:text-violet-600"
                    )}
                  >
                    <span className="block text-xs font-semibold">
                      {HINT_LABELS[lv].title}
                    </span>
                    <span className="block text-[10px] opacity-70">
                      {HINT_LABELS[lv].sub}
                    </span>
                  </button>
                ))}
              </div>

              <div className="min-h-[60px]">
                {loading ? (
                  <div className="flex items-center gap-2 text-xs text-gray-500 py-3">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-500" />
                    Thinking…
                  </div>
                ) : error ? (
                  <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5">
                    <XCircle className="w-3.5 h-3.5 text-red-500 mt-0.5 flex-shrink-0" />
                    <span className="text-xs text-red-600">{error}</span>
                  </div>
                ) : hint ? (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-lg bg-violet-50 border border-violet-100 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold text-violet-600 uppercase tracking-wider">
                        <Lightbulb className="w-3 h-3" />
                        {HINT_LABELS[level ?? 1].title}
                      </span>
                      <button
                        onClick={() => fetchHint(level as 1 | 2 | 3)}
                        className="text-violet-400 hover:text-violet-600 transition-colors"
                        aria-label="Regenerate hint"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {hint}
                    </p>
                  </motion.div>
                ) : null}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

interface AiDebugCardProps {
  challengeId: string;
  language: string;
  code: string;
  testResult: TestResult;
}

/**
 * Shown beneath a failing test case. Asks the model to explain the mismatch
 * without handing over a corrected program.
 */
export function AiDebugCard({ challengeId, language, code, testResult }: AiDebugCardProps) {
  const [explanation, setExplanation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const explain = useCallback(async () => {
    setLoading(true);
    setError(null);
    showLoading("AI is analyzing your code…", null);
    try {
      const res = await aiApi.debug({
        challengeId,
        language,
        code,
        input: testResult.input,
        expected: testResult.expected,
        actual: testResult.actual,
      });
      setExplanation(res.explanation);
    } catch (err) {
      setExplanation(null);
      setError(err instanceof Error ? err.message : "Could not explain this failure.");
    } finally {
      hideLoading();
      setLoading(false);
    }
  }, [challengeId, language, code, testResult]);

  return (
    <div className="mt-2">
      {!explanation && !error && (
        <button
          onClick={explain}
          disabled={loading}
          className="flex items-center gap-1.5 text-[11px] font-medium text-violet-600 hover:text-violet-700 disabled:opacity-50 transition-colors"
        >
          {loading ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Sparkles className="w-3 h-3" />
          )}
          {loading ? "Analyzing…" : "Explain this failure with AI"}
        </button>
      )}

      {error && (
        <div className="flex items-start gap-1.5 rounded-md bg-red-50 border border-red-100 px-2.5 py-2">
          <XCircle className="w-3 h-3 text-red-500 mt-0.5 flex-shrink-0" />
          <span className="text-[11px] text-red-600">{error}</span>
        </div>
      )}

      <AnimatePresence>
        {explanation && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-1.5 rounded-md bg-violet-50 border border-violet-100 px-2.5 py-2">
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1 text-[9px] font-bold text-violet-600 uppercase tracking-wider">
                  <Sparkles className="w-2.5 h-2.5" />
                  AI explanation
                </span>
                <button
                  onClick={() => setExplanation(null)}
                  className="text-violet-400 hover:text-violet-600"
                  aria-label="Dismiss"
                >
                  <XCircle className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[11px] text-gray-700 leading-relaxed whitespace-pre-wrap">
                {explanation}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
