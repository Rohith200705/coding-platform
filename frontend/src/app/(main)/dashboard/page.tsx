"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Flame,
  Zap,
  CheckCircle2,
  Trophy,
  ArrowRight,
  GitBranch,
  Award,
  Sparkles,
  TrendingUp,
  BookOpen,
  Star,
  Medal,
} from "lucide-react";
import { motion, useInView } from "framer-motion";
import { cn } from "@/lib/utils";
import { getDifficultyBg } from "@/lib/utils";
import { progressApi, userApi, challengesApi, achievementsApi, githubApi } from "@/lib/api";
import { showLoading, updateLoading, hideLoading } from "@/lib/loadingStore";
import type { Progress, Challenge, Achievement, GitHubStatus, Enrollment } from "@/types";

const courseNames: Record<string, string> = {
  python: "Python",
  c: "C",
  cpp: "C++",
  java: "Java",
  web: "Web Engineering",
  "data-structure": "Data Structures",
};

const courseColors: Record<string, string> = {
  python: "text-emerald-600",
  c: "text-amber-600",
  cpp: "text-blue-600",
  java: "text-red-600",
  web: "text-purple-600",
  "data-structure": "text-cyan-600",
};

const emptyUser = { name: "", username: "", email: "", avatar: "", bio: "", college: "", graduationYear: 0, _id: "" };

const achievementIcons: Record<string, React.ReactNode> = {
  first_steps: <Star className="w-5 h-5 text-yellow-400" />,
  week_warrior: <Medal className="w-5 h-5 text-blue-400" />,
  streak_master: <Flame className="w-5 h-5 text-orange-400" />,
  double_digits: <Sparkles className="w-5 h-5 text-purple-400" />,
};

function FadeIn({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-3">
      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", color)}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm text-gray-400 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [user, setUser] = useState(emptyUser);
  const [todayChallenge, setTodayChallenge] = useState<Challenge | null>(null);
  const [activeCourse, setActiveCourse] = useState<string>("");
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [githubStatus, setGithubStatus] = useState<GitHubStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    async function fetchDashboard() {
      setLoading(true);
      showLoading("Loading dashboard…", 15);
      timers.push(setTimeout(() => { if (!cancelled) updateLoading(undefined, 55); }, 400));
      timers.push(setTimeout(() => { if (!cancelled) updateLoading(undefined, 80); }, 1200));
      try {
        const [enrolledRes, userRes, achievementsRes, githubRes] = await Promise.allSettled([
          progressApi.getEnrolled(),
          userApi.getProfile(),
          achievementsApi.getAll(),
          githubApi.getStatus(),
        ]);
        if (cancelled) return;
        updateLoading(undefined, 90);

        const enrollmentsData = enrolledRes.status === "fulfilled" ? (enrolledRes.value as any).enrollments ?? [] : [];
        const uniqueEnrollments = Object.values(enrollmentsData.reduce((acc: any, e: any) => { acc[e.course] = e; return acc; }, {})) as Enrollment[];
        setEnrollments(uniqueEnrollments);
        setUser(
          userRes.status === "fulfilled" ? (userRes.value as any).user ?? emptyUser : emptyUser
        );
        setAchievements(
          achievementsRes.status === "fulfilled"
            ? (achievementsRes.value as Achievement[])
            : []
        );
        setGithubStatus(
          githubRes.status === "fulfilled"
            ? (githubRes.value as GitHubStatus)
            : { connected: false }
        );

        if (enrollmentsData.length > 0) {
          const sorted = [...enrollmentsData].sort(
            (a: Enrollment, b: Enrollment) => new Date(b.lastActivityAt || 0).getTime() - new Date(a.lastActivityAt || 0).getTime()
          );
          const mostRecent = sorted[0];
          setActiveCourse(mostRecent.course);
          try {
            if (!cancelled) updateLoading("Loading today's challenge…", 95);
            const challengeRes = await challengesApi.getByDay(mostRecent.currentDay || 1, mostRecent.course);
            setTodayChallenge((challengeRes as any).challenge ?? null);
          } catch {
            setTodayChallenge(null);
          }
        }
      } catch {
      } finally {
        timers.forEach(clearTimeout);
        if (!cancelled) {
          updateLoading(undefined, 100);
          setLoading(false);
          timers.push(setTimeout(() => { if (!cancelled) hideLoading(); }, 250));
        }
      }
    }
    fetchDashboard();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      // Clear the overlay on unmount so a late dashboard response can't
      // hide the overlay of the page the user navigated to.
      hideLoading();
    };
  }, []);

  const challenge = todayChallenge ?? null;
  const ach = achievements;

  const totalXp = enrollments.reduce((sum, e) => sum + (e.xp || 0), 0);
  const totalSolved = enrollments.reduce((sum, e) => sum + (e.totalSolved || 0), 0);
  const longestStreak = enrollments.reduce((max, e) => Math.max(max, e.longestStreak || 0), 0);
  const currentStreak = enrollments.reduce((max, e) => Math.max(max, e.streak || 0), 0);

  return (
    <div className="min-h-screen bg-[#f5f5f5] px-4 py-6 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      <FadeIn>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-full px-3 py-1">
                <Flame className="w-4 h-4 text-amber-500" />
                <span className="text-sm font-semibold text-amber-600">
                  {currentStreak} Day Streak
                </span>
              </div>
            </div>
          </div>
          <div className="text-sm text-gray-400">
            {enrollments.length > 0 ? `${enrollments.length} course${enrollments.length > 1 ? 's' : ''} enrolled` : "No courses yet"}
          </div>
        </div>
      </FadeIn>

      {enrollments.length > 0 ? (
        <FadeIn delay={0.05}>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Your Courses</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {enrollments.map((e) => {
                const color = courseColors[e.course] || "text-blue-500";
                const name = courseNames[e.course] || e.course;
                return (
                  <Link
                    key={e.course}
                    href={`/journey/${e.course}`}
                    className="bg-white border border-gray-200 rounded-2xl p-5 hover:border-gray-300 transition-all duration-300 group"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h4 className={cn("font-bold group-hover:opacity-80 transition-opacity", color)}>
                        {name}
                      </h4>
                      <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-gray-900 transition-colors" />
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-400">
                      <span>Day {e.currentDay}</span>
                      <span>{e.completedDays.length} completed</span>
                      <span>{e.xp} XP</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-gray-100 mt-3 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-400"
                        style={{ width: `${Math.round((e.completedDays.length / 60) * 100)}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </FadeIn>
      ) : (
        <FadeIn delay={0.05}>
          <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 text-center">
            <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Register to a Course</h3>
            <p className="text-sm text-gray-400 mb-4">Select a course to start your learning journey</p>
            <Link
              href="/courses"
              className="bg-blue-500 text-gray-900 font-semibold px-6 py-3 rounded-xl text-sm inline-flex items-center gap-2 hover:bg-blue-600 transition-colors"
            >
              Browse Courses
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </FadeIn>
      )}

      {challenge && activeCourse && (
        <FadeIn delay={0.08}>
          <div className="bg-white border border-blue-200 rounded-2xl p-6 sm:p-8 relative overflow-hidden">
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-blue-500/5 rounded-full blur-[60px] pointer-events-none" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative">
              <div className="space-y-3">
                <p className="text-sm text-blue-500 font-semibold uppercase tracking-wide">
                  Today&apos;s Challenge
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                  {challenge.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border",
                      getDifficultyBg(challenge.difficulty)
                    )}
                  >
                    {challenge.difficulty.charAt(0).toUpperCase() +
                      challenge.difficulty.slice(1)}
                  </span>
                  {challenge.topics.map((topic) => (
                    <span
                      key={topic}
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
              <Link
                href={`/day/${challenge.day}?course=${activeCourse}`}
                className="bg-blue-500 text-gray-900 font-semibold px-6 py-3 rounded-xl text-sm inline-flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all hover:bg-blue-600 shrink-0"
              >
                Continue Challenge
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </FadeIn>
      )}

      <FadeIn delay={0.12}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={<Zap className="w-5 h-5 text-yellow-400" />}
            label="Total XP"
            value={totalXp.toLocaleString()}
            color="bg-yellow-50"
          />
          <StatCard
            icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            label="Solved"
            value={`${totalSolved} challenges`}
            color="bg-emerald-50"
          />
          <StatCard
            icon={<Trophy className="w-5 h-5 text-blue-400" />}
            label="Courses"
            value={`${enrollments.length}`}
            color="bg-blue-50"
          />
          <StatCard
            icon={<Flame className="w-5 h-5 text-orange-400" />}
            label="Best Streak"
            value={`${longestStreak} days`}
            color="bg-orange-50"
          />
        </div>
      </FadeIn>

      <FadeIn delay={0.14}>
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <GitBranch className="w-5 h-5" />
            GitHub Status
          </h3>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
              <GitBranch className="w-5 h-5 text-gray-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">
                {githubStatus?.connected ? "Connected" : "Not connected"}
              </p>
              <p className="text-xs text-gray-400">
                Connect GitHub to auto-commit solutions
              </p>
            </div>
          </div>
        </div>
      </FadeIn>

      {ach.length > 0 && (
        <FadeIn delay={0.18}>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Award className="w-5 h-5" />
              Achievements
            </h3>
            <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4">
              {ach.map((a) => (
                <div
                  key={a._id}
                  className="bg-white border border-gray-200 rounded-2xl p-5 min-w-[200px] flex flex-col items-center text-center shrink-0 hover:border-gray-300 transition-all duration-300 group"
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-100 to-blue-50 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                    {achievementIcons[a.type] ?? (
                      <Trophy className="w-5 h-5 text-blue-500" />
                    )}
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                  <p className="text-xs text-gray-400 mt-1">{a.description}</p>
                  <div className="flex items-center gap-1 mt-2 text-xs text-amber-500 font-medium">
                    <Zap className="w-3 h-3" />
                    +{a.xp} XP
                  </div>
                </div>
              ))}
            </div>
          </div>
        </FadeIn>
      )}

      <div className="h-8 md:h-0" />
    </div>
  );
}