"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckSquare, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/Card";

interface QuizOption {
  text: string;
  correct: boolean;
}

interface QuizQuestion {
  question: string;
  options: QuizOption[];
  explanation: string;
}

const QUESTIONS: QuizQuestion[] = [
  {
    question: "What data structure gives O(1) lookup time?",
    options: [
      { text: "Array", correct: false },
      { text: "Hash Map", correct: true },
      { text: "Linked List", correct: false },
      { text: "Stack", correct: false },
    ],
    explanation:
      "A hash map computes an index from the key, so lookup, insert and delete are O(1) on average. Arrays are O(1) only when you already know the index.",
  },
];

/**
 * Quick quiz card. Rendered on every viewport (mobile, tablet, desktop) —
 * picking an option reveals whether it was right and why.
 */
export function QuickQuiz() {
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  const question = QUESTIONS[questionIdx];
  const isCorrect = selected !== null && question.options[selected]?.correct;

  const choose = (idx: number) => {
    if (revealed) return;
    setSelected(idx);
    setRevealed(true);
  };

  const reset = () => {
    setSelected(null);
    setRevealed(false);
    setQuestionIdx((prev) => (prev + 1) % QUESTIONS.length);
  };

  return (
    <Card variant="default" padding="md">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-emerald-500" />
          <h2 className="text-sm font-semibold text-emerald-600 uppercase tracking-wider">Quick Quiz</h2>
        </div>
        <span className="text-[10px] text-gray-400">
          Question {questionIdx + 1} / {QUESTIONS.length}
        </span>
      </div>

      <div className="space-y-3">
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
          <p className="text-sm text-gray-700 mb-3">{question.question}</p>
          <div className="space-y-2">
            {question.options.map((opt, i) => {
              const picked = selected === i;
              const showAsCorrect = revealed && opt.correct;
              const showAsWrong = revealed && picked && !opt.correct;
              return (
                <button
                  key={i}
                  onClick={() => choose(i)}
                  disabled={revealed}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-lg text-xs font-medium border transition-all",
                    "disabled:cursor-default",
                    showAsCorrect
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                      : showAsWrong
                        ? "bg-red-50 text-red-600 border-red-300"
                        : revealed
                          ? "bg-white text-gray-400 border-gray-200"
                          : "bg-white text-gray-600 hover:bg-primary/5 hover:text-primary border-gray-200 hover:border-primary/30"
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    {opt.text}
                    {showAsCorrect && <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />}
                    {showAsWrong && <XCircle className="w-3.5 h-3.5 flex-shrink-0" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence>
          {revealed && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div
                className={cn(
                  "rounded-xl border px-4 py-3",
                  isCorrect ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"
                )}
              >
                <p
                  className={cn(
                    "text-xs font-semibold mb-1",
                    isCorrect ? "text-emerald-700" : "text-amber-700"
                  )}
                >
                  {isCorrect ? "Correct!" : "Not quite — the answer is Hash Map."}
                </p>
                <p className="text-xs text-gray-600 leading-relaxed">{question.explanation}</p>
                <button
                  onClick={reset}
                  className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-500 hover:text-primary transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Next question
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Card>
  );
}
