"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Flame,
  Zap,
  CheckCircle2,
  Trophy,
  ArrowRight,
  Calendar,
  Sparkles,
  TrendingUp,
  X,
  ArrowLeft,
  AlertTriangle,
} from "lucide-react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { cn, getDifficultyBg } from "@/lib/utils";
import { progressApi, challengesApi } from "@/lib/api";
import type { Progress, Challenge } from "@/types";

const courseNames: Record<string, string> = {
  python: "Python",
  c: "C",
  cpp: "C++",
  java: "Java",
  web: "Web Engineering",
  "data-structure": "Data Structures",
};

const courseColors: Record<string, string> = {
  python: "text-emerald-400",
  c: "text-amber-400",
  cpp: "text-blue-400",
  java: "text-red-400",
  web: "text-purple-400",
  "data-structure": "text-cyan-400",
};

const emptyProgress: Progress = {
  _id: "",
  userId: "",
  course: "",
  currentDay: 0,
  completedDays: [],
  streak: 0,
  longestStreak: 0,
  xp: 0,
  rank: 0,
  totalSolved: 0,
  easySolved: 0,
  mediumSolved: 0,
  hardSolved: 0,
  lastActivityAt: "",
};

function FadeIn({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5, delay, ease: "easeOut" }} className={className}>
      {children}
    </motion.div>
  );
}

function DayTile({
  day,
  status,
  onClick,
}: {
  day: number;
  status: "completed" | "current" | "future";
  onClick: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.95 }}
      className={cn(
        "relative aspect-square rounded-xl flex flex-col items-center justify-center text-sm font-bold transition-all duration-300 cursor-pointer border",
        status === "completed" && "bg-emerald-500/15 text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/25",
        status === "current" && "bg-primary/20 text-primary border-primary/40 glow-blue animate-pulse",
        status === "future" && "glass-card text-muted/60 hover:text-muted border-border hover:border-gray-200"
      )}
    >
      {status === "completed" && (
        <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 mb-0.5" />
      )}
      <span className={cn(
        "text-xs sm:text-sm",
        status === "current" && "text-primary"
      )}>
        {day}
      </span>
      {status === "current" && (
        <span className="absolute -bottom-1 -right-1 text-[8px] font-bold bg-primary text-gray-900 rounded-full px-1.5 py-0.5 leading-none">
          NOW
        </span>
      )}
    </motion.button>
  );
}

function DayDetailModal({
  day,
  challengeInfo,
  course,
  onClose,
}: {
  day: number;
  challengeInfo: { title: string; difficulty: string; topics: string[] } | null;
  course: string;
  onClose: () => void;
}) {
  const info = challengeInfo ?? { title: `Day ${day} Challenge`, difficulty: "medium", topics: ["General"] };
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="glass-card glow-blue p-6 max-w-sm w-full"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-primary bg-primary/10 border border-primary/20 rounded-full px-3 py-1">
              Day {day}
            </span>
            <button onClick={onClose} className="text-muted hover:text-gray-900 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          <h3 className="text-lg font-bold mb-3">{info.title}</h3>
          <div className="flex flex-wrap gap-2 mb-4">
            <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border", getDifficultyBg(info.difficulty))}>
              {info.difficulty.charAt(0).toUpperCase() + info.difficulty.slice(1)}
            </span>
            {info.topics.map((t) => (
              <span key={t} className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-50 text-muted border border-border">
                {t}
              </span>
            ))}
          </div>
          <Link
            href={`/day/${day}?course=${course}`}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold btn-gradient text-gray-900"
            onClick={onClose}
          >
            Start Challenge
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default function CourseJourneyPage() {
  const params = useParams();
  const course = params.course as string;
  const [progress, setProgress] = useState<Progress | null>(null);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [progressData, challengeData] = await Promise.allSettled([
          progressApi.get(course),
          challengesApi.getAll(`course=${course}`),
        ]);
        if (!cancelled) {
          if (progressData.status === "fulfilled") {
            setProgress((progressData.value as any).progress ?? null);
          }
          if (challengeData.status === "fulfilled") {
            setChallenges((challengeData.value as any).challenges ?? []);
          }
        }
      } catch {
        // empty
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [course]);

  if (!["python", "c", "cpp", "java", "web", "data-structure"].includes(course)) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="glass-card p-12 text-center max-w-md">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
          <h2 className="text-lg font-semibold mb-2">Invalid Course</h2>
          <p className="text-gray-500 text-sm mb-4">"{course}" is not a valid course.</p>
          <Link href="/courses" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold btn-gradient text-gray-900">
            Browse Courses
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-gray-400 text-sm">Loading journey...</span>
        </motion.div>
      </div>
    );
  }

  if (!progress) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="glass-card p-12 text-center max-w-md">
          <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Not Enrolled</h3>
          <p className="text-sm text-muted mb-4">You haven't registered for this course yet.</p>
          <Link href="/courses" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold btn-gradient text-gray-900">
            Browse Courses
          </Link>
        </div>
      </div>
    );
  }

  const p = progress;
  const totalDays = challenges.length || 60;
  const completionPercent = Math.round((p.completedDays.length / totalDays) * 100);

  const challengeMap: Record<number, Challenge> = {};
  challenges.forEach((c) => { challengeMap[c.day] = c; });

  const getDayStatus = (day: number): "completed" | "current" | "future" => {
    if (p.completedDays.includes(day)) return "completed";
    if (day === p.currentDay) return "current";
    return "future";
  };

  const courseName = courseNames[course] || course;
  const courseColor = courseColors[course] || "text-primary";

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {/* HEADER */}
      <FadeIn>
        <div className="space-y-1">
          <Link href="/courses" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-gray-900 transition-colors mb-2">
            <ArrowLeft className="w-3 h-3" />
            All Courses
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <Calendar className={cn("w-7 h-7", courseColor)} />
            {courseName} Journey
          </h1>
          <p className="text-muted text-sm">Track your progress through the {courseName} challenge</p>
        </div>
      </FadeIn>

      {/* PROGRESS BAR */}
      <FadeIn delay={0.05}>
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted font-medium">Overall Progress</span>
            <span className={cn("text-sm font-bold", courseColor)}>{completionPercent}%</span>
          </div>
          <div className="w-full h-3 rounded-full bg-gray-50 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${completionPercent}%` }}
              transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
              className="h-full rounded-full bg-gradient-to-r from-primary to-secondary"
            />
          </div>
          <div className="flex items-center justify-between mt-2">
            <span className="text-xs text-muted">Day {p.currentDay} of {totalDays}</span>
            <span className="text-xs text-muted">{p.completedDays.length} completed</span>
          </div>
        </div>
      </FadeIn>

      {/* STATS ROW */}
      <FadeIn delay={0.1}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="glass-card p-4 flex flex-col items-center text-center gap-1">
            <Flame className="w-5 h-5 text-orange-400 mb-1" />
            <span className="text-xl font-bold">{p.streak}</span>
            <span className="text-xs text-muted">Current Streak</span>
          </div>
          <div className="glass-card p-4 flex flex-col items-center text-center gap-1">
            <TrendingUp className="w-5 h-5 text-blue-400 mb-1" />
            <span className="text-xl font-bold">{p.longestStreak}</span>
            <span className="text-xs text-muted">Longest Streak</span>
          </div>
          <div className="glass-card p-4 flex flex-col items-center text-center gap-1">
            <Zap className="w-5 h-5 text-yellow-400 mb-1" />
            <span className="text-xl font-bold">{p.xp.toLocaleString()}</span>
            <span className="text-xs text-muted">XP Earned</span>
          </div>
          <div className="glass-card p-4 flex flex-col items-center text-center gap-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-1" />
            <span className="text-xl font-bold">{p.totalSolved}</span>
            <span className="text-xs text-muted">Challenges Solved</span>
          </div>
          <div className="glass-card p-4 flex flex-col items-center text-center gap-1 col-span-2 sm:col-span-3 lg:col-span-1">
            <Sparkles className="w-5 h-5 text-purple-400 mb-1" />
            <span className="text-xl font-bold">{completionPercent}%</span>
            <span className="text-xs text-muted">Completion</span>
          </div>
        </div>
      </FadeIn>

      {/* JOURNEY GRID */}
      <FadeIn delay={0.15}>
        <div className="glass-card p-5">
          <h3 className="text-base font-semibold mb-4 flex items-center gap-2">
            <Trophy className={cn("w-4 h-4", courseColor)} />
            Day-by-Day Journey
          </h3>
          <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-10 gap-2">
            {Array.from({ length: totalDays }, (_, i) => i + 1).map((day) => (
              <DayTile
                key={day}
                day={day}
                status={getDayStatus(day)}
                onClick={() => setSelectedDay(day)}
              />
            ))}
          </div>
        </div>
      </FadeIn>

      {/* LEGEND */}
      <FadeIn delay={0.2}>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-emerald-500/20 border border-emerald-500/30" />
            <span>Completed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-primary/20 border border-primary/30" />
            <span>Current</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-gray-50 border border-border" />
            <span>Upcoming</span>
          </div>
        </div>
      </FadeIn>

      {/* DAY DETAIL MODAL */}
      {selectedDay && (
        <DayDetailModal
          day={selectedDay}
          challengeInfo={challengeMap[selectedDay] ? { title: challengeMap[selectedDay].title, difficulty: challengeMap[selectedDay].difficulty, topics: challengeMap[selectedDay].topics } : null}
          course={course}
          onClose={() => setSelectedDay(null)}
        />
      )}

      <div className="h-8 md:h-0" />
    </div>
  );
}
