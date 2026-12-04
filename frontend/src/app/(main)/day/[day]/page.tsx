"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Eye,
  Send,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Clock,
  MemoryStick,
  Users,
  Code2,
  AlertTriangle,
  BookOpen,
  GraduationCap,
  Lightbulb,
  Terminal,
} from "lucide-react";
import { cn, formatTime, formatMemory } from "@/lib/utils";
import { challengesApi, codeApi, submissionsApi } from "@/lib/api";
import { showLoading, updateLoading, hideLoading } from "@/lib/loadingStore";
import type { Challenge, CodeRunResult, ExecutionStep } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ExecutionVisualizer } from "@/components/ExecutionVisualizer";
import { ConsolePanel } from "@/components/ConsolePanel";
import { AiHintPanel, AiDebugCard } from "@/components/AiAssist";
import { QuickQuiz } from "@/components/QuickQuiz";
import { CompletionModal } from "@/components/CompletionModal";
// Must run before Monaco loads: points the editor at /public/monaco instead
// of the jsdelivr CDN (which trips browser Tracking Prevention).
import "@/lib/monaco";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="h-[400px] md:h-[500px] rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-gray-400">Loading editor...</span>
      </div>
    </div>
  ),
});

const languageMap: Record<string, string> = { python: "python", c: "c", cpp: "cpp", java: "java", html: "html", css: "css", javascript: "javascript", react: "javascript", typescript: "typescript" };
const courseLangMap: Record<string, string[]> = {
  python: ["python"],
  c: ["c"],
  cpp: ["cpp"],
  java: ["java"],
  web: ["html", "css", "javascript", "react", "typescript", "js", "ts", "jsx", "tsx"],
  "data-structure": ["python", "c", "cpp", "java", "javascript"],
};
function getAllowedLangs(starterCode: Record<string, string> | undefined, course: string): string[] {
  const allKeys = Object.keys(starterCode || {}).filter(k => (starterCode as any)[k]);
  const allowed = courseLangMap[course];
  return allowed ? allKeys.filter(k => allowed.includes(k)) : allKeys;
}
type Language = string;

export default function DayPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const dayNumber = Number(params?.day);
  const course = searchParams.get("course") || "python";

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<Language>("python");
  const [code, setCode] = useState("");
  const [runLoading, setRunLoading] = useState(false);
  const [vizLoading, setVizLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [runResult, setRunResult] = useState<CodeRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [vizError, setVizError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [trace, setTrace] = useState<ExecutionStep[]>([]);
  const [showCompletion, setShowCompletion] = useState(false);
  const [completionResult, setCompletionResult] = useState<any>(null);
  const [activeSection, setActiveSection] = useState<"problem" | "tutorial" | "results" | "viz" | "console">("problem");
  const [isMobile, setIsMobile] = useState(false);
  const [expandedExamples, setExpandedExamples] = useState<number[]>([0, 1]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!dayNumber || isNaN(dayNumber)) return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    (async () => {
      setLoading(true);
      // Full-screen overlay with progress so the user can see how far along
      // the page load is (percentage climbs while the request is in flight).
      showLoading("Loading challenge…", 8);
      timers.push(setTimeout(() => { if (!cancelled) updateLoading(undefined, 42); }, 350));
      timers.push(setTimeout(() => { if (!cancelled) updateLoading(undefined, 68); }, 900));
      timers.push(setTimeout(() => { if (!cancelled) updateLoading(undefined, 88); }, 1800));
      try {
        const data: any = await challengesApi.getByDay(dayNumber, course);
        if (!cancelled) setChallenge(data.challenge ?? data);
      } catch {
        if (!cancelled) setChallenge(null);
      } finally {
        timers.forEach(clearTimeout);
        if (!cancelled) {
          updateLoading(undefined, 100);
          setLoading(false);
          // Briefly show 100% before dismissing.
          timers.push(setTimeout(() => { if (!cancelled) hideLoading(); }, 250));
        }
      }
    })();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      // Always clear the overlay on unmount/dep-change so a navigation
      // mid-load can't leave it stuck; the next run re-shows it instantly.
      hideLoading();
    };
  }, [dayNumber, course]);

  useEffect(() => {
    if (challenge) {
      const availableLanguages = getAllowedLangs(challenge.starterCode as Record<string, string>, course);
      if (availableLanguages.length > 0 && !availableLanguages.includes(language)) {
        setLanguage(availableLanguages[0]);
      }
      setCode(challenge.starterCode[language] ?? "");
    }
  }, [challenge, language, course]);

  const THEORY_LANGUAGES = ["html", "css", "react", "typescript", "ts", "jsx", "tsx"];
  // Web challenges are preview-only: their expectations are descriptive strings
  // rather than literal program output, so nothing is executed against them.
  const isTheory = THEORY_LANGUAGES.includes(language) || course === "web";

  const handleRun = useCallback(async () => {
    if (!challenge) return;
    setRunLoading(true);
    setRunResult(null);
    setRunError(null);
    showLoading("Running your code…", null);
    try {
      if (isTheory) {
        setActiveSection("results");
      } else {
        const response: any = await codeApi.run({ code, language, challengeId: challenge._id });
        setRunResult((response.result ?? response) as CodeRunResult);
      }
    } catch (err: any) {
      setRunError(err?.message || 'Run failed. Please try again.');
    } finally {
      hideLoading();
      setRunLoading(false);
      setActiveSection("results");
    }
  }, [code, language, challenge, isTheory]);

  const handleVisualize = useCallback(async () => {
    if (!challenge) return;
    setVizLoading(true);
    setVizError(null);
    showLoading("Generating execution trace…", null);
    try {
      if (isTheory) {
        setTrace([]);
        setVizError("Step-by-step execution visualization is currently available for Python, C and C++ programs.");
      } else {
        const result = await codeApi.visualize({ code, language, challengeSlug: challenge.slug }) as {
          trace?: ExecutionStep[];
          error?: string;
        };
        setTrace(result.trace ?? []);
        setVizError(result.error ?? null);
      }
    } catch (err) {
      setTrace([]);
      setVizError(err instanceof Error ? err.message : "Could not generate an execution trace.");
    } finally {
      hideLoading();
      setVizLoading(false);
      setActiveSection("viz");
    }
  }, [code, language, challenge, isTheory]);

  const handleSubmit = useCallback(async () => {
    if (!challenge) return;
    setSubmitLoading(true);
    setSubmitError(null);
    showLoading("Submitting your solution…", null);
    try {
      const result: any = await submissionsApi.submit({ challengeId: challenge._id, language, code });
      hideLoading();
      setCompletionResult({
        xpEarned: result.xp?.xpEarned ?? result.xpEarned ?? 50,
        newStreak: result.streak?.current ?? result.streak ?? result.newStreak ?? 1,
        githubStatus: result.github?.status ?? result.githubStatus ?? "connected",
        linkedinStatus: result.linkedin?.status ?? result.linkedinStatus ?? "connected",
        achievements: result.achievements ?? [],
        code,
        language,
      });
      setShowCompletion(true);
    } catch (err) {
      hideLoading();
      setCompletionResult(null);
      setShowCompletion(false);
      setSubmitError(
        err instanceof Error && err.message
          ? `Submission failed: ${err.message}`
          : "Submission failed. Please check your connection and try again."
      );
    } finally {
      hideLoading();
      setSubmitLoading(false);
    }
  }, [code, language, challenge]);

  const toggleExample = (index: number) => {
    setExpandedExamples((prev) => prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-gray-50">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-gray-400 text-sm">Loading challenge...</span>
        </motion.div>
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-gray-50">
        <Card variant="glow" padding="lg" className="text-center max-w-md bg-white">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Challenge Not Found</h2>
          <p className="text-gray-500 text-sm mb-4">Day {dayNumber} could not be loaded.</p>
          <Button variant="secondary" onClick={() => router.push("/dashboard")}>Back to Dashboard</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-6 md:py-8">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="mb-6">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <Badge variant="info" className="text-sm font-bold px-3 py-1">Day {challenge.day}</Badge>
            <Badge variant={challenge.difficulty as "easy" | "medium" | "hard"} className="text-sm">
              {challenge.difficulty.charAt(0).toUpperCase() + challenge.difficulty.slice(1)}
            </Badge>
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {challenge.solvedPercentage}% solved
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">{challenge.title}</h1>
          <div className="flex flex-wrap gap-2">
            {challenge.topics.map((topic) => (
              <Badge key={topic} variant="default" className="text-xs">{topic}</Badge>
            ))}
          </div>
        </motion.div>

        <div className="flex flex-col lg:flex-row gap-6">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="w-full lg:w-[420px] lg:flex-shrink-0 space-y-4">
            <div className="flex gap-1 bg-white rounded-xl p-1 border border-gray-200 shadow-sm">
              {(["problem", "tutorial"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveSection(tab)}
                  className={cn(
                    "flex-1 px-3 py-2 rounded-xl text-xs font-medium transition-all",
                    activeSection === tab ? "bg-primary/10 text-primary" : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                  )}
                >
                  {tab === "problem" ? "Problem" : "Tutorial"}
                </button>
              ))}
            </div>

            {activeSection === "problem" && (
              <>
                <Card variant="default" padding="md">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Code2 className="w-4 h-4" />
                    Problem Statement
                  </h2>
                  <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{challenge.description}</div>
                </Card>

                {(challenge.inputDescription || challenge.outputDescription) && (
                  <Card variant="default" padding="md">
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Input / Output</h2>
                    {challenge.inputDescription && (
                      <div className="mb-3">
                        <span className="text-[10px] font-semibold text-emerald-600 uppercase">Input</span>
                        <p className="text-xs text-gray-600 mt-1 leading-relaxed">{challenge.inputDescription}</p>
                      </div>
                    )}
                    {challenge.outputDescription && (
                      <div>
                        <span className="text-[10px] font-semibold text-blue-600 uppercase">Output</span>
                        <p className="text-xs text-gray-600 mt-1 leading-relaxed">{challenge.outputDescription}</p>
                      </div>
                    )}
                  </Card>
                )}

                <Card variant="default" padding="md">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Examples</h2>
                  <div className="space-y-3">
                    {challenge.examples.map((example, idx) => (
                      <div key={idx} className="rounded-xl bg-gray-50 border border-gray-200 overflow-hidden">
                        <button onClick={() => toggleExample(idx)} className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-gray-100 transition-colors">
                          <span className="text-xs font-semibold text-gray-500">Example {idx + 1}</span>
                          <ChevronRight className={cn("w-4 h-4 text-gray-400 transition-transform duration-200", expandedExamples.includes(idx) && "rotate-90")} />
                        </button>
                        <AnimatePresence>
                          {expandedExamples.includes(idx) && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                              <div className="px-4 pb-4 space-y-2">
                                <div>
                                  <span className="text-[10px] font-semibold text-gray-500 uppercase">Input</span>
                                  <pre className="text-xs text-emerald-600 bg-emerald-50 rounded-lg px-3 py-2 mt-1 font-mono border border-emerald-200">{example.input}</pre>
                                </div>
                                <div>
                                  <span className="text-[10px] font-semibold text-gray-500 uppercase">Output</span>
                                  <pre className="text-xs text-blue-600 bg-blue-50 rounded-lg px-3 py-2 mt-1 font-mono border border-blue-200">{example.output}</pre>
                                </div>
                                {example.explanation && (
                                  <div>
                                    <span className="text-[10px] font-semibold text-gray-500 uppercase">Explanation</span>
                                    <p className="text-xs text-gray-600 mt-1 leading-relaxed">{example.explanation}</p>
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card variant="default" padding="md">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Constraints</h2>
                  <ul className="space-y-2">
                    {challenge.constraints.map((constraint, idx) => (
                      <li key={idx} className="text-xs text-gray-600 flex items-start gap-2">
                        <span className="text-primary mt-0.5">{'\u2022'}</span>
                        <code className="font-mono text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded text-[11px]">{constraint}</code>
                      </li>
                    ))}
                  </ul>
                </Card>
              </>
            )}

            {activeSection === "tutorial" && (
              <Card variant="default" padding="md">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Tutorial</h2>
                <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {challenge.tutorial || "No tutorial available for this challenge yet."}
                </div>
              </Card>
            )}
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.2 }} className="flex-1 min-w-0 space-y-4">
            {isMobile ? (
              <div className="space-y-4">
                <Card variant="default" padding="md">
                  <div className="flex items-center gap-2 mb-3">
                    <GraduationCap className="w-5 h-5 text-primary" />
                    <h2 className="text-sm font-semibold text-primary uppercase tracking-wider">Lesson</h2>
                  </div>
                  <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {challenge.tutorial || "Read the problem description below and understand the approach before coding on desktop."}
                  </div>
                </Card>

                <Card variant="default" padding="md">
                  <div className="flex items-center gap-2 mb-3">
                    <Lightbulb className="w-5 h-5 text-amber-500" />
                    <h2 className="text-sm font-semibold text-amber-600 uppercase tracking-wider">Key Concepts</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {challenge.topics.map((topic) => (
                      <span key={topic} className="inline-flex items-center rounded-full px-3 py-1.5 text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                        {topic}
                      </span>
                    ))}
                  </div>
                </Card>

                <QuickQuiz />

                <Card variant="default" padding="md">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Examples</h2>
                  <div className="space-y-3">
                    {challenge.examples.map((example, idx) => (
                      <div key={idx} className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                        <span className="text-[10px] font-semibold text-gray-500 uppercase">Example {idx + 1}</span>
                        <div className="mt-2 space-y-2">
                          <div>
                            <span className="text-[10px] font-semibold text-emerald-600 uppercase">Input</span>
                            <pre className="text-xs text-emerald-600 bg-emerald-50 rounded-lg px-3 py-2 mt-1 font-mono border border-emerald-200">{example.input}</pre>
                          </div>
                          <div>
                            <span className="text-[10px] font-semibold text-blue-600 uppercase">Output</span>
                            <pre className="text-xs text-blue-600 bg-blue-50 rounded-lg px-3 py-2 mt-1 font-mono border border-blue-200">{example.output}</pre>
                          </div>
                          {example.explanation && (
                            <p className="text-xs text-gray-600 leading-relaxed">{example.explanation}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Button variant="primary" size="lg" className="w-full" onClick={() => handleSubmit()} loading={submitLoading}>
                  <CheckCircle2 className="w-4 h-4" />
                  Mark as Learned
                </Button>
                <p className="text-center text-[11px] text-gray-400">
                  Use a computer to write and submit code
                </p>
              </div>
            ) : (
              <>
                <Card variant="default" padding="none" className="overflow-hidden bg-gray-900 border-gray-800">
                  <div className="flex items-center border-b border-gray-800 bg-gray-900 overflow-x-auto">
                    {getAllowedLangs(challenge.starterCode as Record<string, string>, course).map((lang) => (
                      <button key={lang} onClick={() => setLanguage(lang)} className={cn("px-5 py-3 text-sm font-medium transition-all duration-200 relative whitespace-nowrap", language === lang ? "text-primary" : "text-gray-500 hover:text-gray-300")}>
                        {lang === "cpp" ? "C++" : lang === "c" ? "C" : lang.charAt(0).toUpperCase() + lang.slice(1)}
                        {language === lang && (
                          <motion.div layoutId="lang-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" transition={{ type: "spring", stiffness: 300, damping: 30 }} />
                        )}
                      </button>
                    ))}
                  </div>
                  <MonacoEditor
                    height="450px"
                    language={languageMap[language] ?? "python"}
                    value={code}
                    onChange={(val) => setCode(val ?? "")}
                    theme="vs-dark"
                    options={{
                      fontSize: 14,
                      minimap: { enabled: false },
                      lineNumbers: "on",
                      wordWrap: "on",
                      scrollBeyondLastLine: false,
                      padding: { top: 16, bottom: 16 },
                      fontFamily: "'Geist Mono', 'JetBrains Mono', monospace",
                      roundedSelection: true,
                      cursorBlinking: "smooth",
                      smoothScrolling: true,
                      tabSize: language === "python" ? 4 : 2,
                      automaticLayout: true,
                    }}
                  />
                </Card>

                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" size="lg" onClick={handleRun} loading={runLoading} className="flex-1 min-w-[100px]">
                    <Play className="w-4 h-4" />
                    Run
                  </Button>
                  <Button
                    variant="ghost"
                    size="lg"
                    onClick={() => setActiveSection(activeSection === "console" ? "results" : "console")}
                    className={cn(
                      "flex-1 min-w-[100px]",
                      activeSection === "console" && "bg-primary/10 text-primary"
                    )}
                  >
                    <Terminal className="w-4 h-4" />
                    Console
                  </Button>
                  <Button variant="ghost" size="lg" onClick={handleVisualize} loading={vizLoading} className="flex-1 min-w-[100px]">
                    <Eye className="w-4 h-4" />
                    Visualize
                  </Button>
                  <Button variant="primary" size="lg" onClick={handleSubmit} loading={submitLoading} className="flex-1 min-w-[100px]">
                    <Send className="w-4 h-4" />
                    Submit
                  </Button>
                </div>

                {submitError && (
                  <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3">
                    <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-red-600">{submitError}</span>
                  </div>
                )}

                <AiHintPanel challengeId={challenge._id} language={language} code={code} />
                <QuickQuiz />
              </>
            )}

            <AnimatePresence mode="wait">
              {activeSection === "results" && runError && (
                <motion.div key="error" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
                  <Card variant="default" padding="md">
                    <div className="flex items-center gap-3 text-red-500">
                      <XCircle className="w-5 h-5 flex-shrink-0" />
                      <span className="text-sm">{runError}</span>
                    </div>
                  </Card>
                </motion.div>
              )}
              {activeSection === "results" && runResult && (
                <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
                  <TestResultsPanel result={runResult} challengeId={challenge._id} language={language} code={code} />
                </motion.div>
              )}
              {activeSection === "results" && !runResult && !runError && isTheory && (
                <motion.div key="preview" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
                  <HtmlPreview code={code} language={language} title="Output Preview" />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {activeSection === "console" && (
                <motion.div key="console" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
                  <ConsolePanel code={code} language={language} />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {activeSection === "viz" && (
                <motion.div key="viz" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
                  {isTheory ? (
                    <HtmlPreview code={challenge?.examples?.[0]?.output || code} language={language} title="Expected Output" />
                  ) : vizLoading ? (
                    <Card variant="default" padding="lg" className="text-center">
                      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-sm text-gray-400">Generating execution trace...</p>
                    </Card>
                  ) : (
                    <ExecutionVisualizer trace={trace} code={code} language={language} error={vizError} />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>

      <CompletionModal
        isOpen={showCompletion}
        onClose={() => setShowCompletion(false)}
        result={completionResult}
        day={challenge.day}
        challengeTitle={challenge.title}
      />
    </div>
  );
}

function HtmlPreview({ code, language, title }: { code: string; language: string; title: string }) {
  const srcdoc = (() => {
    if (language === "javascript" || language === "js") {
      return `<html><head><style>body{font-family:monospace;background:#1a1a2e;color:#e0e0e0;padding:16px;margin:0;white-space:pre-wrap;}</style></head><body><div id="output"></div><script>const _el=document.getElementById('output');const _log=[];const _origLog=console.log;console.log=(...args)=>{_log.push(args.map(String).join(' '));_el.textContent=_log.join('\\n');};try{${code}}catch(e){_el.textContent='Error: '+e.message;}</script></body></html>`;
    }
    return code;
  })();

  return (
    <Card variant="default" padding="none" className="overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2 bg-white">
        <Eye className="w-4 h-4 text-primary" />
        <span className="text-sm font-medium text-gray-700">{title}</span>
      </div>
      <iframe
        srcDoc={srcdoc}
        className="w-full bg-white"
        style={{ height: 350, border: "none" }}
        title="Preview"
      />
    </Card>
  );
}

function TestResultsPanel({
  result,
  challengeId,
  language,
  code,
}: {
  result: CodeRunResult;
  challengeId: string;
  language: string;
  code: string;
}) {
  return (
    <Card variant="default" padding="md">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
          <CheckCircle2 className={cn("w-4 h-4", result.status === "accepted" ? "text-emerald-500" : "text-red-500")} />
          Test Results
        </h3>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <Clock className="w-3.5 h-3.5" />
            {formatTime(result.runtime)}
          </span>
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <MemoryStick className="w-3.5 h-3.5" />
            {formatMemory(result.memory)}
          </span>
        </div>
      </div>

      <div className={cn("rounded-xl px-4 py-3 mb-4 flex items-center justify-between", result.passed === result.total ? "bg-emerald-50 border border-emerald-200" : "bg-red-50 border border-red-200")}>
        <div className="flex items-center gap-2">
          {result.passed === result.total ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          ) : (
            <XCircle className="w-5 h-5 text-red-500" />
          )}
          <span className={cn("font-semibold text-sm", result.passed === result.total ? "text-emerald-600" : "text-red-600")}>
            {result.passed}/{result.total} Test Cases Passed
          </span>
        </div>
        <Badge variant={result.status === "accepted" ? "success" : "warning"}>
          {result.status.replace(/_/g, " ").toUpperCase()}
        </Badge>
      </div>

      <div className="space-y-2">
        {result.testResults.map((tr, idx) => (
          <div key={idx} className={cn("rounded-xl px-4 py-3 border transition-all", tr.passed ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200")}>
            <div className="flex items-center gap-2 mb-2">
              {tr.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
              <span className="text-xs font-semibold text-gray-700">Test Case {idx + 1}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div>
                <span className="text-gray-500 uppercase font-semibold">Input</span>
                <pre className="text-gray-700 bg-gray-100 rounded px-2 py-1 mt-1 font-mono">{tr.input}</pre>
              </div>
              <div>
                <span className="text-gray-500 uppercase font-semibold">Expected</span>
                <pre className="text-blue-600 bg-blue-50 rounded px-2 py-1 mt-1 font-mono">{tr.expected}</pre>
              </div>
              <div>
                <span className="text-gray-500 uppercase font-semibold">Actual</span>
                <pre className={cn("rounded px-2 py-1 mt-1 font-mono", tr.passed ? "text-emerald-600 bg-emerald-50" : "text-red-600 bg-red-50")}>{tr.actual}</pre>
              </div>
            </div>
            {!tr.passed && (
              <AiDebugCard
                challengeId={challengeId}
                language={language}
                code={code}
                testResult={tr}
              />
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}