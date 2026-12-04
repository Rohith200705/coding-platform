"use client";

import { useState, useEffect, useRef } from "react";
import {
  User,
  MapPin,
  GraduationCap,
  Calendar,
  Trophy,
  Flame,
  Zap,
  CheckCircle2,
  Star,
  Medal,
  Sparkles,
  Award,
  Lock,
  GitBranch,
  Share2,
  Edit3,
  X,
  ChevronRight,
  TrendingUp,
} from "lucide-react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { cn, getDifficultyBg } from "@/lib/utils";
import { userApi, progressApi, achievementsApi, githubApi, linkedinApi } from "@/lib/api";
import type { Progress, Achievement, GitHubStatus, LinkedInStatus } from "@/types";
import { ProgressBar } from "@/components/ui/ProgressBar";
import FlipCard from "@/components/ui/FlipCard";

const defaultAchievements = [
  { id: "first_steps", title: "First Steps", description: "Solved your first challenge", icon: Star, earned: false, xp: 50 },
  { id: "week_warrior", title: "Week Warrior", description: "Maintained a 7-day streak", icon: Medal, earned: false, xp: 200 },
  { id: "streak_master", title: "Streak Master", description: "10+ day streak", icon: Flame, earned: false, xp: 300 },
  { id: "double_digits", title: "Double Digits", description: "Solved 10 challenges", icon: Sparkles, earned: false, xp: 250 },
  { id: "speed_demon", title: "Speed Demon", description: "Completed a challenge in under 5 minutes", icon: Zap, earned: false, xp: 150 },
  { id: "quiz_master", title: "Quiz Master", description: "Score 100% on 5 challenges in a row", icon: Trophy, earned: false, xp: 500 },
  { id: "code_ninja", title: "Code Ninja", description: "Solve 20 challenges", icon: Award, earned: false, xp: 400 },
  { id: "half_way", title: "Half Way", description: "Complete 30 days of the journey", icon: TrendingUp, earned: false, xp: 350 },
  { id: "marathon", title: "Marathon", description: "Maintain a 30-day streak", icon: Flame, earned: false, xp: 1000 },
  { id: "legend", title: "Legend", description: "Complete all 60 days", icon: Trophy, earned: false, xp: 2000 },
];

function FadeIn({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5, delay, ease: "easeOut" }} className={className}>
      {children}
    </motion.div>
  );
}

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [githubStatus, setGithubStatus] = useState<GitHubStatus | null>(null);
  const [linkedinStatus, setLinkedinStatus] = useState<LinkedInStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editCollege, setEditCollege] = useState("");
  const [editGithub, setEditGithub] = useState("");
  const [editLinkedin, setEditLinkedin] = useState("");
  const [editTwitter, setEditTwitter] = useState("");
  const [editInstagram, setEditInstagram] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const urlParams = new URLSearchParams(window.location.search);
    const linkedinCallback = urlParams.get("linkedin");

    (async () => {
      setLoading(true);
      try {
        const [userRes, progressRes, ghRes, liRes] = await Promise.allSettled([
          userApi.getProfile(),
          progressApi.get(),
          githubApi.getStatus(),
          linkedinApi.getStatus(),
        ]);
        if (!cancelled) {
          setUser(userRes.status === "fulfilled" ? (userRes.value as any).user ?? null : null);
          setProgress(progressRes.status === "fulfilled" ? (progressRes.value as any).progress ?? null : null);
          setGithubStatus(ghRes.status === "fulfilled" ? (ghRes.value as GitHubStatus) : { connected: false });
          setLinkedinStatus(liRes.status === "fulfilled" ? (liRes.value as LinkedInStatus) : { connected: false });
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setProgress(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
        if (linkedinCallback) {
          window.history.replaceState({}, "", "/profile");
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const p: Progress = progress ?? {
    _id: "", userId: "", course: "", currentDay: 0, completedDays: [], streak: 0, longestStreak: 0,
    xp: 0, rank: 0, totalSolved: 0, easySolved: 0, mediumSolved: 0,
    hardSolved: 0, lastActivityAt: "",
  };
  const completionPercent = Math.round(((p.completedDays?.length ?? 0) / 60) * 100);

  const openEdit = () => {
    setEditName(user?.name ?? "");
    setEditBio(user?.bio ?? "");
    setEditCollege(user?.college ?? "");
    setEditGithub(user?.socialLinks?.github ?? "");
    setEditLinkedin(user?.socialLinks?.linkedin ?? "");
    setEditTwitter(user?.socialLinks?.twitter ?? "");
    setEditInstagram(user?.socialLinks?.instagram ?? "");
    setAvatarPreview(user?.avatar ?? null);
    setShowEditModal(true);
  };

  const connectGitHub = async () => {
    try {
      const { url } = await githubApi.connect();
      window.location.href = url;
    } catch (err: any) {
      console.error("Failed to connect GitHub:", err);
    }
  };

  const connectLinkedIn = async () => {
    try {
      const { url } = await linkedinApi.connect();
      window.location.href = url;
    } catch (err: any) {
      console.error("Failed to connect LinkedIn:", err);
    }
  };

  const disconnectGitHub = async () => {
    try {
      await githubApi.disconnect();
      setGithubStatus({ connected: false });
    } catch (err: any) {
      console.error("Failed to disconnect GitHub:", err);
    }
  };

  const disconnectLinkedIn = async () => {
    try {
      await linkedinApi.disconnect();
      setLinkedinStatus({ connected: false });
    } catch (err: any) {
      console.error("Failed to disconnect LinkedIn:", err);
    }
  };

  if (!user && !loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
          <User className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No profile data</h3>
          <p className="text-sm text-gray-600">Log in to see your profile</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6">
      <FadeIn>
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <FlipCard
            frontTitle={user?.name ?? "User"}
            backTitle="Follow Me"
            avatar={user?.avatar || avatarPreview || undefined}
            socialIcons
          />
          <div className="flex-1 text-center sm:text-left">
            <h1 className="text-2xl font-bold text-gray-900">{user?.name ?? "User"}</h1>
            <p className="text-sm text-gray-500">@{user?.username ?? ""}</p>
            {user?.bio && <p className="text-sm text-gray-600 mt-2 max-w-md">{user.bio}</p>}

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3">
              {user?.college && (
                <span className="flex items-center gap-1.5 text-xs text-gray-500">
                  <GraduationCap className="w-3.5 h-3.5" />
                  {user.college}
                </span>
              )}
              {user?.graduationYear > 0 && (
                <span className="flex items-center gap-1.5 text-xs text-gray-500">
                  <Calendar className="w-3.5 h-3.5" />
                  Class of {user.graduationYear}
                </span>
              )}
            </div>

            <button
              onClick={openEdit}
              className="mt-4 bg-white border border-gray-200 px-4 py-2 rounded-xl text-sm font-medium text-gray-600 hover:text-blue-600 hover:border-blue-300 transition-all inline-flex items-center gap-2"
            >
              <Edit3 className="w-4 h-4" />
              Edit Profile
            </button>
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={0.05}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
            <Zap className="w-5 h-5 text-yellow-500 mx-auto mb-2" />
            <p className="text-xl font-bold text-yellow-500">{p.xp.toLocaleString()}</p>
            <p className="text-xs text-gray-500">Total XP</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
            <Trophy className="w-5 h-5 text-blue-500 mx-auto mb-2" />
            <p className="text-xl font-bold text-blue-500">#{p.rank}</p>
            <p className="text-xs text-gray-500">Rank</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
            <Flame className="w-5 h-5 text-orange-500 mx-auto mb-2" />
            <p className="text-xl font-bold text-orange-500">{p.streak}</p>
            <p className="text-xs text-gray-500">Day Streak</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-2" />
            <p className="text-xl font-bold text-emerald-500">{p.totalSolved}</p>
            <p className="text-xs text-gray-500">Challenges Solved</p>
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={0.1}>
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-gray-900 mb-4">Difficulty Breakdown</h3>
          <div className="space-y-4">
            <ProgressBar
              label="Easy"
              value={(p.easySolved / Math.max(p.totalSolved, 1)) * 100}
              showPercentage
              color="bg-emerald-500"
            />
            <ProgressBar
              label="Medium"
              value={(p.mediumSolved / Math.max(p.totalSolved, 1)) * 100}
              showPercentage
              color="bg-amber-500"
            />
            <ProgressBar
              label="Hard"
              value={(p.hardSolved / Math.max(p.totalSolved, 1)) * 100}
              showPercentage
              color="bg-red-500"
            />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-gray-200">
            <div className="text-center">
              <p className="text-lg font-bold text-emerald-500">{p.easySolved}</p>
              <p className="text-xs text-gray-500">Easy</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-amber-500">{p.mediumSolved}</p>
              <p className="text-xs text-gray-500">Medium</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-red-500">{p.hardSolved}</p>
              <p className="text-xs text-gray-500">Hard</p>
            </div>
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={0.15}>
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-500" />
            Achievements
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {defaultAchievements.map((ach) => {
              const Icon = ach.icon;
              return (
                <motion.div
                  key={ach.id}
                  whileHover={{ scale: ach.earned ? 1.03 : 1 }}
                  className={cn(
                    "bg-white border border-gray-200 rounded-2xl p-4 flex flex-col items-center text-center gap-2 transition-all duration-300",
                    ach.earned ? "shadow-md" : "opacity-50 grayscale"
                  )}
                >
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center",
                    ach.earned ? "bg-blue-50" : "bg-gray-100"
                  )}>
                    {ach.earned ? (
                      <Icon className="w-5 h-5 text-blue-500" />
                    ) : (
                      <Lock className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                  <p className="text-xs font-bold text-gray-900">{ach.title}</p>
                  <p className="text-[10px] text-gray-500 leading-tight">{ach.description}</p>
                  <div className="flex items-center gap-1 text-[10px] text-yellow-500 font-medium">
                    <Zap className="w-2.5 h-2.5" />
                    {ach.xp} XP
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={0.2}>
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-4">Connected Services</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                <GitBranch className="w-6 h-6 text-gray-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900">GitHub</p>
                <p className="text-xs text-gray-500 truncate">
                  {githubStatus?.connected ? "Connected" : "Not connected"}
                </p>
              </div>
              {githubStatus?.connected ? (
                <button
                  onClick={disconnectGitHub}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-all"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={connectGitHub}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-all"
                >
                  Connect
                </button>
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                <Share2 className="w-6 h-6 text-[#0A66C2]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900">LinkedIn</p>
                <p className="text-xs text-gray-500 truncate">
                  {linkedinStatus?.connected ? "Connected" : "Not connected"}
                </p>
              </div>
              {linkedinStatus?.connected ? (
                <button
                  onClick={disconnectLinkedIn}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-all"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={connectLinkedIn}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-all"
                >
                  Connect
                </button>
              )}
            </div>
          </div>
        </div>
      </FadeIn>

      <AnimatePresence>
        {showEditModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowEditModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-white border border-gray-200 rounded-2xl p-6 max-w-md w-full space-y-5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">Edit Profile</h2>
                <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-gray-500 font-medium block mb-1.5">Profile Photo</label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-8 h-8 text-gray-400" />
                      )}
                    </div>
                    <label className="cursor-pointer px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200 transition-all">
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => setAvatarPreview(reader.result as string);
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-500 font-medium block mb-1.5">Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-blue-400 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium block mb-1.5">Bio</label>
                  <textarea
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-blue-400 transition-colors resize-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium block mb-1.5">College</label>
                  <input
                    type="text"
                    value={editCollege}
                    onChange={(e) => setEditCollege(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-blue-400 transition-colors"
                  />
                </div>

                <div className="pt-2 border-t border-gray-200">
                  <p className="text-xs text-gray-500 font-medium mb-3">Social Links</p>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <GitBranch className="w-4 h-4 text-gray-500 shrink-0" />
                      <input
                        type="text"
                        value={editGithub}
                        onChange={(e) => setEditGithub(e.target.value)}
                        placeholder="GitHub username"
                        className="flex-1 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-blue-400 transition-colors"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <Share2 className="w-4 h-4 text-[#0A66C2] shrink-0" />
                      <input
                        type="text"
                        value={editLinkedin}
                        onChange={(e) => setEditLinkedin(e.target.value)}
                        placeholder="LinkedIn profile URL"
                        className="flex-1 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-blue-400 transition-colors"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 border border-gray-200 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    setSaving(true);
                    try {
                      const res = await userApi.updateProfile({
                        name: editName,
                        bio: editBio,
                        college: editCollege,
                        avatar: avatarPreview || undefined,
                      });
                      setUser({ ...user, ...res.user });
                    } catch (err) {
                      console.error("Failed to update profile:", err);
                    } finally {
                      setSaving(false);
                      setShowEditModal(false);
                    }
                  }}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50 transition-all"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="h-8 md:h-0" />
    </div>
  );
}
