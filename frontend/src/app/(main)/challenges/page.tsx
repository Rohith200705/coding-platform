"use client";

import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Filter,
  Code,
  ArrowRight,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Zap,
  X,
} from "lucide-react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { cn, getDifficultyBg } from "@/lib/utils";
import { challengesApi } from "@/lib/api";
import type { Challenge } from "@/types";

const difficultyOptions = ["All", "Easy", "Medium", "Hard"];
const courseOptions = ["All", "Python", "C", "C++", "Java", "Web Engineering", "Data Structure"];
const statusOptions = ["All", "Completed", "Unsolved"];
const topicList = ["All", "Arrays", "Hash Map", "Stack", "String", "Linked List", "Tree", "DP", "Sliding Window", "Binary Search", "Design", "Web", "OOP"];

function FadeIn({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5, delay, ease: "easeOut" }} className={className}>
      {children}
    </motion.div>
  );
}

function ChallengeCard({ challenge, index }: { challenge: Challenge; index: number }) {
  return (
    <FadeIn delay={index * 0.04}>
      <div className="glass-card p-5 flex flex-col gap-3 h-full glass-card-hover transition-all duration-300 group">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-primary bg-primary/10 border border-primary/20 rounded-full px-2.5 py-0.5">
              Day {challenge.day}
            </span>
            {challenge.folder && (
              <span className="text-[10px] font-medium text-gray-400 bg-gray-100 border border-gray-200 rounded-full px-2 py-0.5 capitalize">
                {challenge.folder}
              </span>
            )}
          </div>
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <Trophy className="w-3 h-3" />
            {challenge.solvedPercentage}% solved
          </span>
        </div>

        <h3 className="text-base font-bold text-gray-900 group-hover:text-primary transition-colors leading-snug">
          {challenge.title}
        </h3>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border", getDifficultyBg(challenge.difficulty))}>
            {challenge.difficulty.charAt(0).toUpperCase() + challenge.difficulty.slice(1)}
          </span>
          {challenge.topics.slice(0, 2).map((topic) => (
            <span key={topic} className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-gray-100 text-gray-400 border border-gray-200">
              {topic}
            </span>
          ))}
          {challenge.topics.length > 2 && (
            <span className="text-[10px] text-gray-400">+{challenge.topics.length - 2}</span>
          )}
        </div>

        <div className="mt-auto pt-2">
          <div className="w-full h-1.5 rounded-full bg-gray-200 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-all duration-700" style={{ width: `${challenge.solvedPercentage}%` }} />
          </div>
        </div>

        <Link
          href={`/day/${challenge.day}?course=${challenge.course}`}
          className="mt-2 flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-sm font-semibold bg-gray-100 text-gray-600 hover:bg-primary/10 hover:text-primary border border-gray-200 hover:border-primary/30 transition-all duration-300"
        >
          Practice
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </FadeIn>
  );
}

function FilterPill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200 whitespace-nowrap",
        active ? "bg-primary/20 text-primary border-primary/30" : "bg-gray-100 text-gray-400 border-gray-200 hover:bg-gray-200 hover:text-gray-600"
      )}
    >
      {label}
    </button>
  );
}

function ChallengesContent() {
  const searchParams = useSearchParams();
  const urlCourse = searchParams.get("course") || "All";

  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [topic, setTopic] = useState("All");
  const [course, setCourse] = useState(urlCourse);
  const [status, setStatus] = useState("All");
  const [showTopicDropdown, setShowTopicDropdown] = useState(false);

  useEffect(() => {
    setCourse(urlCourse);
  }, [urlCourse]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const params = course && course !== "All" ? `course=${course}` : "";
        const data = await challengesApi.getAll(params);
        const list = Array.isArray(data) ? data : data?.challenges ?? [];
        if (!cancelled) setChallenges(list);
      } catch {
        if (!cancelled) setChallenges([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [course]);

  const filtered = useMemo(() => {
    let result = [...challenges];
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) => c.title.toLowerCase().includes(q) || c.topics.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (difficulty !== "All") {
      result = result.filter((c) => c.difficulty === difficulty.toLowerCase());
    }
    if (course && course !== "All") {
      result = result.filter((c) => c.course === course.toLowerCase());
    }
    if (topic !== "All") {
      result = result.filter((c) => c.topics.includes(topic));
    }
    if (status === "Completed") {
      result = result.filter((c) => c.solvedPercentage >= 70);
    } else if (status === "Unsolved") {
      result = result.filter((c) => c.solvedPercentage < 70);
    }
    result.sort((a, b) => a.day - b.day);
    return result;
  }, [challenges, search, difficulty, topic, course, status]);

  return (
    <div className="min-h-screen bg-[#f5f5f5] px-4 py-6 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <FadeIn>
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Challenges</h1>
          <p className="text-gray-400 text-sm">Browse and practice coding challenges</p>
        </div>
      </FadeIn>

      <FadeIn delay={0.05}>
        <div className="glass-card p-1 flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 px-4 py-2.5">
            <Search className="w-4 h-4 text-gray-400 shrink-0" />
            <input
              type="text"
              placeholder="Search challenges or topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm text-gray-900 placeholder:text-gray-400 outline-none"
            />
            {search && (
              <button onClick={() => setSearch("")} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={0.08}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400 font-medium mr-1">Difficulty:</span>
            {difficultyOptions.map((d) => (
              <FilterPill key={d} label={d} active={difficulty === d} onClick={() => setDifficulty(d)} />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400 font-medium mr-1">Course:</span>
            {courseOptions.map((l) => (
              <FilterPill key={l} label={l} active={course === l} onClick={() => setCourse(l)} />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400 font-medium mr-1">Status:</span>
            {statusOptions.map((s) => (
              <FilterPill key={s} label={s} active={status === s} onClick={() => setStatus(s)} />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 font-medium mr-1">Topic:</span>
            <div className="relative">
              <button
                onClick={() => setShowTopicDropdown(!showTopicDropdown)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200",
                  topic !== "All" ? "bg-primary/20 text-primary border-primary/30" : "bg-gray-100 text-gray-400 border-gray-200 hover:bg-gray-200"
                )}
              >
                {topic}
                <ChevronDown className={cn("w-3 h-3 transition-transform", showTopicDropdown && "rotate-180")} />
              </button>
              <AnimatePresence>
                {showTopicDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute top-full left-0 mt-2 w-48 glass-card p-2 z-50 max-h-60 overflow-y-auto"
                  >
                    {topicList.map((t) => (
                      <button
                        key={t}
                        onClick={() => { setTopic(t); setShowTopicDropdown(false); }}
                        className={cn(
                          "w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-all",
                          topic === t ? "bg-primary/20 text-primary" : "text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={0.1}>
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-400">
            Showing <span className="text-gray-900 font-medium">{filtered.length}</span> challenge{filtered.length !== 1 ? "s" : ""}
          </p>
        </div>
      </FadeIn>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-card p-5 space-y-3 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-16" />
              <div className="h-5 bg-gray-200 rounded w-3/4" />
              <div className="flex gap-2">
                <div className="h-5 bg-gray-200 rounded w-16" />
                <div className="h-5 bg-gray-200 rounded w-20" />
              </div>
              <div className="h-1 bg-gray-200 rounded w-full mt-4" />
              <div className="h-9 bg-gray-200 rounded-xl w-full mt-2" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <FadeIn>
          <div className="glass-card p-12 text-center">
            <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No challenges found</h3>
            <p className="text-sm text-gray-400 mb-6">Try adjusting your filters or search query</p>
            <button
              onClick={() => { setSearch(""); setDifficulty("All"); setTopic("All"); setCourse("All"); setStatus("All"); }}
              className="btn-gradient text-white font-semibold px-6 py-2.5 rounded-xl text-sm inline-flex items-center gap-2"
            >
              Clear All Filters
              <X className="w-4 h-4" />
            </button>
          </div>
        </FadeIn>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((challenge, i) => (
            <ChallengeCard key={challenge._id} challenge={challenge} index={i} />
          ))}
        </div>
      )}

      <div className="h-8 md:h-0" />
    </div>
  );
}

export default function ChallengesPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#f5f5f5]">
        <div className="w-12 h-12 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <ChallengesContent />
    </Suspense>
  );
}
