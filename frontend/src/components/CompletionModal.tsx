"use client";

import { useEffect, useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Sparkles,
  Trophy,
  Flame,
  GitBranch,
  Share2,
  ChevronRight,
  Star,
  Award,
  ExternalLink,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { githubApi, linkedinApi } from "@/lib/api";

interface CompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: {
    xpEarned: number;
    newStreak: number;
    githubStatus: string;
    linkedinStatus: string;
    achievements: { title: string; description: string; xp: number }[];
    code?: string;
    language?: string;
  } | null;
  day?: number;
  challengeTitle?: string;
}

function ConfettiParticle({ delay }: { delay: number }) {
  const colors = [
    "bg-primary",
    "bg-amber-400",
    "bg-emerald-400",
    "bg-blue-400",
    "bg-purple-400",
    "bg-pink-400",
  ];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const x = Math.random() * 200 - 100;
  const rotation = Math.random() * 360;

  return (
    <motion.div
      initial={{ opacity: 1, y: 0, x: 0, rotate: 0, scale: 1 }}
      animate={{
        opacity: 0,
        y: -150 - Math.random() * 100,
        x: x,
        rotate: rotation,
        scale: 0.5,
      }}
      transition={{
        duration: 1.5 + Math.random() * 1,
        delay: delay,
        ease: "easeOut",
      }}
      className={cn("absolute w-2 h-2 rounded-full", color)}
      style={{
        left: `${40 + Math.random() * 20}%`,
        top: "50%",
      }}
    />
  );
}

export function CompletionModal({
  isOpen,
  onClose,
  result,
  day = 12,
  challengeTitle = "Two Sum",
}: CompletionModalProps) {
  const [pushing, setPushing] = useState(false);
  const [pushed, setPushed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    // Only lock scrolling when there is an actual modal on screen. Locking
    // while `result` is null froze the page with nothing visible.
    const visible = isOpen && !!result;
    if (visible) {
      document.addEventListener("keydown", handleKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, result, onClose]);

  if (!result) return null;

  const isLinkedInConnected =
    result.linkedinStatus === "connected" ||
    result.linkedinStatus?.startsWith("demo") ||
    result.linkedinStatus === "published" ||
    result.linkedinStatus === "demo_published";

  const handlePushToGitHub = async () => {
    if (!result?.code || !result?.language) {
      alert("Unable to push to GitHub because the submitted code is unavailable.");
      return;
    }

    setPushing(true);
    try {
      await githubApi.commit({
        day: day ?? 0,
        challengeTitle: challengeTitle ?? "",
        code: result.code,
        language: result.language,
      });
      setPushed(true);
    } catch (err: any) {
      console.error("GitHub push failed:", err);
      alert(err?.message || "Unable to push to GitHub. Please connect your account first.");
    } finally {
      setPushing(false);
    }
  };

  const handleShareLinkedIn = async () => {
    if (!isLinkedInConnected) {
      alert("Please connect your LinkedIn account first before sharing.");
      return;
    }

    setSharing(true);
    try {
      await linkedinApi.share({
        title: `Day ${day} Complete: ${challengeTitle}`,
        text: `I just completed Day ${day} of the ABTalks 60-day coding challenge! 🎉 Solved: ${challengeTitle}`,
      });
      setShared(true);
    } catch (err: any) {
      console.error("LinkedIn share failed:", err);
      alert(err?.message || "Unable to share to LinkedIn. Please try again later.");
    } finally {
      setSharing(false);
    }
  };

  if (!result) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

          <motion.div
            initial={{ scale: 0.85, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.85, opacity: 0, y: 30 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-2xl bg-white border border-gray-200 shadow-2xl overflow-hidden"
          >
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {Array.from({ length: 30 }).map((_, i) => (
                <ConfettiParticle key={i} delay={i * 0.03} />
              ))}
            </div>

            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-all"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative p-8 text-center">
              <motion.div
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 200,
                  damping: 15,
                  delay: 0.2,
                }}
                className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-50 to-amber-100 border-2 border-amber-200 flex items-center justify-center mx-auto mb-4"
              >
                <Trophy className="w-10 h-10 text-amber-500" />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <h2 className="text-2xl font-bold text-gray-900 mb-1">
                  Day {day} Complete!
                </h2>
                <p className="text-sm text-gray-500 mb-6">
                  SOLVED: {challengeTitle}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4 }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-50 border border-amber-200 mb-6"
              >
                <Sparkles className="w-5 h-5 text-amber-500" />
                <span className="text-2xl font-bold text-amber-600">
                  +{result.xpEarned} XP
                </span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.45 }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-50 border border-orange-200 mb-4"
              >
                <Flame className="w-4 h-4 text-orange-500" />
                <span className="text-sm font-bold text-orange-600">
                  {result.newStreak} Day Streak
                </span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6"
              >
                <button
                  onClick={handlePushToGitHub}
                  disabled={pushing || pushed}
                  className={cn(
                    "rounded-xl border p-4 flex flex-col items-center gap-2 transition-all",
                    pushed
                      ? "bg-emerald-50 border-emerald-200"
                      : "bg-gray-50 border-gray-200 hover:bg-gray-100 hover:border-gray-300"
                  )}
                >
                  {pushed ? (
                    <Check className="w-6 h-6 text-emerald-500" />
                  ) : (
                    <GitBranch className="w-6 h-6 text-gray-500" />
                  )}
                  <span className={cn("text-sm font-semibold", pushed ? "text-emerald-600" : "text-gray-900")}>
                    {pushed ? "Pushed to GitHub" : pushing ? "Pushing..." : "Push to GitHub"}
                  </span>
                  {!pushed && !pushing && (
                    <span className="text-[10px] text-gray-400">Save your solution</span>
                  )}
                </button>

                <button
                  onClick={handleShareLinkedIn}
                  disabled={sharing || shared}
                  className={cn(
                    "rounded-xl border p-4 flex flex-col items-center gap-2 transition-all",
                    shared
                      ? "bg-emerald-50 border-emerald-200"
                      : "bg-gray-50 border-gray-200 hover:bg-gray-100 hover:border-[#0A66C2]/30"
                  )}
                >
                  {shared ? (
                    <Check className="w-6 h-6 text-emerald-500" />
                  ) : (
                    <Share2 className="w-6 h-6 text-[#0A66C2]" />
                  )}
                  <span className={cn("text-sm font-semibold", shared ? "text-emerald-600" : "text-gray-900")}>
                    {shared ? "Shared on LinkedIn" : sharing ? "Sharing..." : "Share on LinkedIn"}
                  </span>
                  {!shared && !sharing && (
                    <span className="text-[10px] text-gray-400">Post your achievement</span>
                  )}
                </button>
              </motion.div>

              {result.achievements && result.achievements.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="mb-6"
                >
                  <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center justify-center gap-1.5">
                    <Award className="w-3 h-3" />
                    Achievements Unlocked
                  </div>
                  <div className="space-y-2">
                    {result.achievements.map((ach, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.7 + idx * 0.1 }}
                        className="flex items-center gap-3 rounded-xl bg-gray-50 border border-gray-200 px-4 py-3 text-left"
                      >
                        <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                          <Star className="w-5 h-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-gray-900">
                            {ach.title}
                          </div>
                          <div className="text-xs text-gray-400">
                            {ach.description}
                          </div>
                        </div>
                        <div className="text-xs text-amber-500 font-semibold">
                          +{ach.xp} XP
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="space-y-3"
              >
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={onClose}
                >
                  Continue to Next Day
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <button
                  onClick={onClose}
                  className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
                >
                  Close
                </button>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
