"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Play, Terminal, Trash2, Clock, AlertTriangle, Info } from "lucide-react";
import { cn, formatTime } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { codeApi } from "@/lib/api";
import { showLoading, hideLoading } from "@/lib/loadingStore";
import type { ConsoleResult } from "@/types";

interface ConsolePanelProps {
  code: string;
  language: string;
}

const STATUS_META: Record<
  ConsoleResult["status"],
  { label: string; className: string }
> = {
  ok: { label: "SUCCESS", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  error: { label: "ERROR", className: "bg-red-500/15 text-red-400 border-red-500/30" },
  timeout: { label: "TIME LIMIT", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  theory: { label: "PREVIEW ONLY", className: "bg-sky-500/15 text-sky-400 border-sky-500/30" },
};

export function ConsolePanel({ code, language }: ConsolePanelProps) {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<ConsoleResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [result, error]);

  const handleRun = useCallback(async () => {
    setLoading(true);
    setError(null);
    showLoading("Running in console…", null);
    try {
      const res = (await codeApi.console({ code, language, input })) as {
        result: ConsoleResult;
      };
      setResult(res.result);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Could not run code.");
    } finally {
      hideLoading();
      setLoading(false);
    }
  }, [code, language, input]);

  const handleClear = () => {
    setResult(null);
    setError(null);
  };

  const statusMeta = result ? STATUS_META[result.status] : null;
  const hasOutput = !!result?.stdout || !!result?.stderr;

  return (
    <Card variant="default" padding="none" className="overflow-hidden bg-gray-900 border-gray-800">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-800 bg-gray-900">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold text-gray-300 uppercase tracking-wider">
            Console
          </span>
        </div>
        <div className="flex items-center gap-3">
          {result && (
            <>
              <span className="flex items-center gap-1 text-[11px] text-gray-500">
                <Clock className="w-3 h-3" />
                {formatTime(result.runtime)}
              </span>
              <span
                className={cn(
                  "text-[10px] font-bold px-2 py-0.5 rounded border",
                  statusMeta?.className
                )}
              >
                {statusMeta?.label}
              </span>
            </>
          )}
          <button
            onClick={handleClear}
            className="text-gray-500 hover:text-gray-300 transition-colors"
            aria-label="Clear console"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
            Input (stdin)
          </label>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={"Type input here, e.g.\n5\n1 2 3 4 5"}
            spellCheck={false}
            className="w-full h-20 resize-y rounded-lg bg-gray-950 border border-gray-800 px-3 py-2 text-xs font-mono text-gray-200 placeholder-gray-600 focus:outline-none focus:border-emerald-600 transition-colors"
          />
        </div>

        <div className="flex gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handleRun}
            loading={loading}
            className="flex-1"
          >
            <Play className="w-3.5 h-3.5" />
            Run
          </Button>
        </div>

        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
            Output
          </label>
          <div
            ref={outputRef}
            className="h-44 overflow-auto rounded-lg bg-gray-950 border border-gray-800 px-3 py-2.5"
          >
            {loading && !hasOutput ? (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <div className="w-3.5 h-3.5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                Running…
              </div>
            ) : error ? (
              <pre className="text-xs font-mono text-red-400 whitespace-pre-wrap">{error}</pre>
            ) : !result ? (
              <div className="flex flex-col items-start gap-1.5 text-xs text-gray-600">
                <span className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  No output yet.
                </span>
                <span className="text-[11px] text-gray-700">
                  Add input above and press Run to execute your code.
                </span>
              </div>
            ) : result.status === "theory" ? (
              <div className="flex items-start gap-2 text-xs text-sky-400">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                <span>
                  This language is preview-only — open the results tab to see the rendered output.
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {result.stdout && (
                  <pre className="text-xs font-mono text-emerald-300 whitespace-pre-wrap break-words">
                    {result.stdout}
                  </pre>
                )}
                {result.stderr && (
                  <pre className="text-xs font-mono text-red-400 whitespace-pre-wrap break-words">
                    {result.stderr}
                  </pre>
                )}
                {!result.stdout && !result.stderr && (
                  <span className="text-xs text-gray-600 italic">
                    Program ran successfully with no output.
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
