"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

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
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const tabs = ["Python", "JavaScript", "C++"] as const;
type Tab = (typeof tabs)[number];

const codeSnippets: Record<
  Tab,
  { filename: string; gradient: string; code: string }
> = {
  Python: {
    filename: "two_sum.py",
    gradient: "from-yellow-400 via-blue-500 to-indigo-600",
    code: `def two_sum(nums, target):
    hash_map = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in hash_map:
            return [hash_map[diff], i]
        hash_map[num] = i`,
  },
  JavaScript: {
    filename: "twoSum.js",
    gradient: "from-yellow-300 via-amber-400 to-orange-500",
    code: `function twoSum(nums, target) {
  const map = new Map();
  for (let i = 0; i < nums.length; i++) {
    const diff = target - nums[i];
    if (map.has(diff)) return [map.get(diff), i];
    map.set(nums[i], i);
  }
}`,
  },
  "C++": {
    filename: "two_sum.cpp",
    gradient: "from-blue-400 via-indigo-500 to-purple-600",
    code: `vector<int> twoSum(vector<int>& nums, int t) {
  unordered_map<int,int> m;
  for (int i = 0; i < nums.size(); i++) {
    int diff = t - nums[i];
    if (m.count(diff)) return {m[diff], i};
    m[nums[i]] = i;
  }
}`,
  },
};

export default function LandingPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("Python");
  const snippet = codeSnippets[activeTab];

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-gray-900 overflow-hidden">
      {/* Top Navigation */}
      <header className="absolute top-0 left-0 right-0 z-50">
        <div className="max-w-[1400px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                AB
              </span>
              <span className="text-gray-900">Talks</span>
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <button
              onClick={() => setActiveTab("Python")}
              className={cn(
                "text-sm font-medium transition-colors",
                activeTab === "Python"
                  ? "text-gray-900"
                  : "text-gray-400 hover:text-gray-600"
              )}
            >
              Python
            </button>
            <button
              onClick={() => setActiveTab("JavaScript")}
              className={cn(
                "text-sm font-medium transition-colors",
                activeTab === "JavaScript"
                  ? "text-gray-900"
                  : "text-gray-400 hover:text-gray-600"
              )}
            >
              JavaScript
            </button>
            <button
              onClick={() => setActiveTab("C++")}
              className={cn(
                "text-sm font-medium transition-colors",
                activeTab === "C++"
                  ? "text-gray-900"
                  : "text-gray-400 hover:text-gray-600"
              )}
            >
              C++
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <div className="min-h-screen flex">
        {/* Left Side - Vertical Label + Stats */}
        <div className="hidden lg:flex flex-col items-center justify-between w-16 border-r border-gray-200 py-8">
          <div className="rotate-[-90deg] whitespace-nowrap text-[10px] font-semibold tracking-[0.25em] text-gray-400 uppercase">
            ABTalks Platform
          </div>
        </div>

        {/* Center Content */}
        <div className="flex-1 flex flex-col lg:flex-row">
          {/* Left Column - Text + Stats */}
          <div className="flex-1 flex flex-col justify-center px-8 lg:px-16 py-12 lg:py-0">
            <FadeIn>
              <h1 className="text-5xl sm:text-6xl lg:text-[5.5rem] font-black tracking-tight leading-[0.9] mb-8">
                CODING
                <br />
                <span className="text-gray-900">JOURNEY</span>
              </h1>
            </FadeIn>

            <FadeIn delay={0.1}>
              <div className="flex items-center gap-6 text-xs text-gray-500 mb-12">
                <span>Daily challenges in Python, JS, C++</span>
                <span className="w-px h-4 bg-gray-300" />
                <span>Visual code execution</span>
              </div>
            </FadeIn>

            {/* Stats */}
            <FadeIn delay={0.2}>
              <div className="space-y-6 mb-12">
                <div>
                  <div className="text-4xl font-bold text-gray-900">60</div>
                  <div className="text-sm text-gray-400">Day Challenge</div>
                </div>
                <div>
                  <div className="text-4xl font-bold text-gray-900">500+</div>
                  <div className="text-sm text-gray-400">Problems</div>
                </div>
              </div>
            </FadeIn>

            <FadeIn delay={0.3}>
              <button
                onClick={() => router.push("/courses")}
                className="inline-flex items-center gap-2 bg-gray-900 text-white font-semibold px-6 py-3 rounded-lg text-sm hover:bg-gray-800 transition-colors w-fit"
              >
                Choose Path
                <ChevronRight className="w-4 h-4" />
              </button>
            </FadeIn>
          </div>

          {/* Right Column - Floating Cards */}
          <div className="flex-1 relative flex items-center justify-center px-8 py-12 lg:py-0 min-h-[500px] lg:min-h-screen">
            {/* Background gradient shape */}
            <div className="absolute inset-0 overflow-hidden">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-br from-purple-400 via-pink-400 to-orange-300 rounded-[3rem] rotate-12 opacity-80 blur-sm" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-gradient-to-br from-cyan-300 via-blue-400 to-purple-500 rounded-[3rem] -rotate-6 opacity-70" />
            </div>

            {/* Floating Cards Stack */}
            <div className="relative w-full max-w-[400px] h-[350px]">
              {/* Card 1 - Back (purple/pink) */}
              <motion.div
                className="absolute top-6 left-4 right-8 h-[200px] rounded-2xl shadow-2xl overflow-hidden"
                animate={{ rotate: [4, 6, 4], y: [0, -4, 0] }}
                transition={{
                  duration: 5,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400" />
                <div className="absolute inset-0 p-5 flex flex-col justify-between text-white">
                  <div className="flex justify-between items-start">
                    <span className="text-xs opacity-70">ABTalks</span>
                    <span className="text-[10px] opacity-50">Day 30</span>
                  </div>
                  <div>
                    <div className="text-lg font-bold tracking-wide">
                      Achievement Card
                    </div>
                    <div className="text-xs opacity-70 mt-0.5">
                      Arrays &amp; Strings
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Card 2 - Middle (teal/cyan) */}
              <motion.div
                className="absolute top-20 left-0 right-4 h-[200px] rounded-2xl shadow-2xl overflow-hidden"
                animate={{ rotate: [-2, -4, -2], y: [0, 6, 0] }}
                transition={{
                  duration: 6,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.5,
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-teal-400 via-cyan-400 to-blue-500" />
                <div className="absolute inset-0 p-5 flex flex-col justify-between text-white">
                  <div className="flex justify-between items-start">
                    <span className="text-xs opacity-70">ABTalks</span>
                    <span className="text-[10px] opacity-50">Day 45</span>
                  </div>
                  <div>
                    <div className="text-lg font-bold tracking-wide">
                      Achievement Card
                    </div>
                    <div className="text-xs opacity-70 mt-0.5">
                      Trees &amp; Graphs
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Card 3 - Front (main code card) */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 30, rotate: -6 }}
                  animate={{ opacity: 1, y: 0, rotate: -6 }}
                  exit={{ opacity: 0, y: -30, rotate: -6 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="absolute top-32 left-2 right-0 h-[220px] rounded-2xl shadow-2xl overflow-hidden border border-gray-200/20"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-400 via-orange-500 to-pink-500" />
                  <div className="absolute inset-[2px] bg-gray-900 rounded-[14px] m-[1px]">
                    {/* Code editor */}
                    <div className="flex items-center gap-1.5 px-3 py-2 border-b border-white/5">
                      <div className="w-2 h-2 rounded-full bg-red-500/60" />
                      <div className="w-2 h-2 rounded-full bg-yellow-500/60" />
                      <div className="w-2 h-2 rounded-full bg-green-500/60" />
                      <span className="ml-2 text-[10px] text-gray-500 font-mono">
                        {snippet.filename}
                      </span>
                    </div>
                    <pre className="p-3 text-[11px] leading-4 font-mono overflow-hidden">
                      <code>
                        {snippet.code.split("\n").map((line, i) => (
                          <span key={i} className="block text-gray-300">
                            {line}
                          </span>
                        ))}
                      </code>
                    </pre>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Tabs */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 lg:hidden z-50">
        <div className="flex gap-1 bg-white rounded-2xl p-1.5 shadow-xl border border-gray-100">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-semibold transition-all",
                activeTab === tab
                  ? "bg-gray-900 text-white"
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
