"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Code, Clock, CheckCircle2, BookOpen, BarChart3 } from "lucide-react";
import { motion, useInView } from "framer-motion";
import { cn } from "@/lib/utils";
import { challengesApi, progressApi } from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";
import type { Course, Enrollment } from "@/types";
import GeneratingLoader from "@/components/ui/GeneratingLoader";

const courseMeta: Record<string, { color: string; bg: string; icon: string; description: string; learningOutcomes: string[] }> = {
  python: {
    color: "text-emerald-600",
    bg: "bg-emerald-50 border-emerald-200",
    icon: "🐍",
    description: "Start with clean syntax and master Python fundamentals",
    learningOutcomes: ["Variables, loops, and functions", "Data structures (lists, dicts, sets)", "File handling and error management", "Object-oriented programming", "Real-world project building"],
  },
  c: {
    color: "text-amber-600",
    bg: "bg-amber-50 border-amber-200",
    icon: "🔧",
    description: "Learn low-level memory management and systems programming",
    learningOutcomes: ["Pointers and memory management", "Arrays and strings", "Structs and linked lists", "File I/O operations", "Build a shell interpreter"],
  },
  cpp: {
    color: "text-blue-600",
    bg: "bg-blue-50 border-blue-200",
    icon: "⚙️",
    description: "Master OOP, STL, and high-performance coding",
    learningOutcomes: ["Classes and inheritance", "STL containers and algorithms", "Templates and generics", "Memory management", "Competitive programming patterns"],
  },
  java: {
    color: "text-red-600",
    bg: "bg-red-50 border-red-200",
    icon: "☕",
    description: "Build enterprise-grade applications with strong typing",
    learningOutcomes: ["OOP principles in depth", "Collections framework", "Exception handling", "Generics and streams", "Multithreading basics"],
  },
  web: {
    color: "text-purple-600",
    bg: "bg-purple-50 border-purple-200",
    icon: "🌐",
    description: "Learn HTML, CSS, JavaScript, React and full-stack web development",
    learningOutcomes: ["HTML5 semantic markup", "CSS Flexbox & Grid layouts", "JavaScript DOM manipulation", "React components & hooks", "REST API integration"],
  },
  "data-structure": {
    color: "text-cyan-600",
    bg: "bg-cyan-50 border-cyan-200",
    icon: "📊",
    description: "Master arrays, trees, graphs, hash maps and core data structures",
    learningOutcomes: ["Arrays and linked lists", "Stacks and queues", "Trees and graphs", "Hash maps and sets", "Algorithm complexity analysis"],
  },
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

function getDifficultyCounts(days: Course["days"]) {
  return days.reduce(
    (acc, d) => {
      acc[d.difficulty as keyof typeof acc]++;
      return acc;
    },
    { easy: 0, medium: 0, hard: 0 }
  );
}

function CourseCard({ course, index, enrollment, onEnroll }: { course: Course; index: number; enrollment: Enrollment | null; onEnroll: (course: string) => void }) {
  const router = useRouter();
  const meta = courseMeta[course.course] || courseMeta.python;
  const days = Array.from(
    new Map(course.days.map((day) => [day.day, day])).values()
  ).sort((a, b) => a.day - b.day);
  const totalDays = days.length;
  const counts = getDifficultyCounts(days);
  const [enrolling, setEnrolling] = useState(false);
  const isEnrolled = !!enrollment;
  const progressPercent = enrollment ? Math.round((enrollment.completedDays.length / totalDays) * 100) : 0;

  const handleEnroll = async () => {
    if (!isAuthenticated()) {
      router.push("/login");
      return;
    }
    setEnrolling(true);
    await onEnroll(course.course);
    setEnrolling(false);
  };

  return (
    <FadeIn delay={index * 0.1}>
      <div className="glass-card p-6 flex flex-col gap-4 h-full transition-all duration-300 group hover:shadow-lg hover:shadow-gray-200/50">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{meta.icon}</span>
            <div>
              <h3 className="text-lg font-bold text-gray-900 group-hover:text-blue-500 transition-colors">
                {course.name}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">{meta.description}</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded-full px-2.5 py-0.5">
            {totalDays} Days
          </span>
        </div>

        {isEnrolled ? (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-emerald-500">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-xs font-medium">Enrolled</span>
            </div>
            <div className="flex items-center gap-1.5 text-gray-500">
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="text-xs">{enrollment.completedDays.length}/{totalDays} days ({progressPercent}%)</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium border bg-emerald-50 text-emerald-600 border-emerald-200">
              {counts.easy} Easy
            </span>
            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium border bg-amber-50 text-amber-600 border-amber-200">
              {counts.medium} Medium
            </span>
            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium border bg-red-50 text-red-600 border-red-200">
              {counts.hard} Hard
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
            <BookOpen className="w-3 h-3" />
            What you'll learn
          </div>
          <ul className="space-y-1">
            {meta.learningOutcomes.map((outcome) => (
              <li key={outcome} className="flex items-center gap-1.5 text-xs text-gray-600">
                <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                {outcome}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {days
            .flatMap((d) => d.topics)
            .filter((t, i, arr) => arr.indexOf(t) === i)
            .slice(0, 6)
            .map((topic) => (
              <span key={topic} className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                {topic}
              </span>
            ))}
        </div>

        <div className="mt-auto pt-2">
          <div className="flex items-center gap-1 text-[10px] text-gray-400 mb-1.5">
            <Clock className="w-3 h-3" />
            Curriculum
          </div>
          <div className="flex gap-1">
            {days.slice(0, 20).map((d) => (
              <div
                key={d.day}
                className={cn(
                  "flex-1 h-2 rounded-full transition-all",
                  d.difficulty === "easy" && "bg-emerald-300",
                  d.difficulty === "medium" && "bg-amber-300",
                  d.difficulty === "hard" && "bg-red-300"
                )}
              />
            ))}
            {totalDays > 20 && <span className="text-[10px] text-gray-400">+{totalDays - 20}</span>}
          </div>
        </div>

        {isEnrolled ? (
          <Link
            href={`/journey/${course.course}`}
            className="mt-2 flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 transition-all duration-300"
          >
            Continue Journey
            <ArrowRight className="w-4 h-4" />
          </Link>
        ) : (
          <button
            onClick={handleEnroll}
            disabled={enrolling}
            className="mt-2 flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-semibold bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-all duration-300 disabled:opacity-50"
          >
            {enrolling ? "Enrolling..." : "Register for Course"}
            {!enrolling && <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
          </button>
        )}
      </div>
    </FadeIn>
  );
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [courseData, enrolledData] = await Promise.allSettled([
          challengesApi.getCourses(),
          progressApi.getEnrolled(),
        ]);
        if (!cancelled) {
          if (courseData.status === "fulfilled") setCourses((courseData.value as any).courses ?? []);
          if (enrolledData.status === "fulfilled") {
            const raw = (enrolledData.value as any).enrollments ?? [];
            setEnrollments(Object.values(raw.reduce((acc: any, e: any) => { acc[e.course] = e; return acc; }, {})) as Enrollment[]);
          }
        }
      } catch {
        if (!cancelled) { setCourses([]); setEnrollments([]); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleEnroll = async (course: string) => {
    try {
      const result = await progressApi.enroll(course);
      setEnrollments((prev) => [...prev, result.progress]);
    } catch (err) {
      console.error("Enrollment failed:", err);
    }
  };

  const enrollmentMap = new Map(enrollments.map((e) => [e.course, e]));

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <FadeIn>
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Choose Your Path</h1>
          <p className="text-gray-500 text-sm">Register for courses and start your coding journey</p>
        </div>
      </FadeIn>

      {enrollments.length > 0 && (
        <FadeIn delay={0.05}>
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Your Enrolled Courses</h3>
            <div className="flex flex-wrap gap-3">
              {enrollments.map((e) => (
                <Link
                  key={e.course}
                  href={`/journey/${e.course}`}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 text-sm font-medium hover:bg-emerald-100 transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {courseMeta[e.course]?.icon} {courseMeta[e.course] ? (e.course === 'data-structure' ? 'Data Structures' : e.course.charAt(0).toUpperCase() + e.course.slice(1)) : e.course}
                  <span className="text-xs text-emerald-400">Day {e.currentDay}</span>
                </Link>
              ))}
            </div>
          </div>
        </FadeIn>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <GeneratingLoader text="Loading Courses" />
        </div>
      ) : courses.length === 0 ? (
        <FadeIn>
          <div className="glass-card p-12 text-center">
            <Code className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No courses available</h3>
            <p className="text-sm text-gray-500">Check back soon for new content</p>
          </div>
        </FadeIn>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {courses.map((course, i) => (
            <CourseCard
              key={course.course}
              course={course}
              index={i}
              enrollment={enrollmentMap.get(course.course) || null}
              onEnroll={handleEnroll}
            />
          ))}
        </div>
      )}

      <div className="h-8 md:h-0" />
    </div>
  );
}
