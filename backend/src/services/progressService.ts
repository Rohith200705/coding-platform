import { Progress } from '../models/Progress';

interface Submission {
  challengeId: string;
  challengeTitle: string;
  difficulty: string;
  day: number;
  language: string;
  xpEarned: number;
}

const XP_VALUES: Record<string, number> = {
  easy: 50,
  medium: 100,
  hard: 200,
};

export const getOrCreateProgress = async (userId: string, course: string = 'python') => {
  let progress = await Progress.findOne({ userId, course });
  if (!progress) {
    progress = await Progress.create({
      userId,
      course,
      currentDay: 0,
      completedDays: [],
      streak: 0,
      longestStreak: 0,
      lastActivityAt: null,
      xp: 0,
      easySolved: 0,
      mediumSolved: 0,
      hardSolved: 0,
      totalSolved: 0,
      rank: 0,
    });
  }
  return progress;
};

export const getEnrolledCourses = async (userId: string) => {
  const all = await Progress.find({ userId }).select('course currentDay completedDays xp totalSolved streak longestStreak lastActivityAt');
  const seen = new Set<string>();
  return all.filter((p) => {
    if (seen.has(p.course)) return false;
    seen.add(p.course);
    return true;
  });
};

export const updateProgressAfterSubmission = async (
  userId: string,
  challengeId: string,
  submission: Submission,
  course: string = 'python'
) => {
  const progress = await getOrCreateProgress(userId, course);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const difficulty = submission.difficulty.toLowerCase();
  const xpEarned = XP_VALUES[difficulty] || 50;

  if (!progress.completedDays.includes(submission.day)) {
    progress.completedDays.push(submission.day);
  }

  if (progress.lastActivityAt) {
    const lastActivity = new Date(progress.lastActivityAt);
    const lastDay = new Date(lastActivity.getFullYear(), lastActivity.getMonth(), lastActivity.getDate());
    const diffDays = Math.floor((today.getTime() - lastDay.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      progress.streak += 1;
    } else if (diffDays === 0) {
      // Same day, no change to streak
    } else {
      progress.streak = 1;
    }
  } else {
    progress.streak = 1;
  }

  if (progress.streak > progress.longestStreak) {
    progress.longestStreak = progress.streak;
  }

  progress.xp += xpEarned;

  switch (difficulty) {
    case 'easy':
      progress.easySolved += 1;
      break;
    case 'medium':
      progress.mediumSolved += 1;
      break;
    case 'hard':
      progress.hardSolved += 1;
      break;
  }

  progress.totalSolved += 1;

  const sortedDays = [...progress.completedDays].sort((a, b) => a - b);
  let nextDay = 0;
  for (const day of sortedDays) {
    if (day === nextDay) {
      nextDay++;
    } else {
      break;
    }
  }
  progress.currentDay = nextDay;

  progress.lastActivityAt = now;

  await progress.save();

  return progress;
};
