import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from './config/env';
import { User } from './models/User';
import { Challenge } from './models/Challenge';
import { Progress } from './models/Progress';
import { Achievement } from './models/Achievement';
import { Submission } from './models/Submission';
import { SocialPost } from './models/SocialPost';
import { GitHubConnection } from './models/GitHubConnection';
import { LinkedInConnection } from './models/LinkedInConnection';
import {
  allPythonChallenges,
  allCChallenges,
  allCppChallenges,
  allJavaChallenges,
  allWebChallenges,
  allDSChallenges,
} from './seed/challenges';

const oid = (id: string) => new mongoose.Types.ObjectId(id);
const demoUserId = oid('65a1b2c3d4e5f6a7b8c9d0e1');

const COURSES = [
  { course: 'python', problems: allPythonChallenges },
  { course: 'c', problems: allCChallenges },
  { course: 'cpp', problems: allCppChallenges },
  { course: 'java', problems: allJavaChallenges },
  { course: 'web', problems: allWebChallenges },
  { course: 'data-structure', problems: allDSChallenges },
] as const;

const COURSE_DURATION = 60;
const DEFAULT_PASSWORD = bcrypt.hashSync('password123', 10);

// The only account in the database: a demo learner with real course progression.
const demoUser = {
  _id: demoUserId,
  name: 'Rohith',
  username: 'rohith',
  email: 'rohith@abtalks.dev',
  password: DEFAULT_PASSWORD,
  avatar: '',
  bio: 'Passionate developer on a 60-day coding journey',
  college: 'IIIT Hyderabad',
  graduationYear: 2025,
  createdAt: new Date('2025-01-01'),
};

const XP_VALUES: Record<string, number> = { easy: 50, medium: 100, hard: 200 };

interface ProgressSeed {
  userId: mongoose.Types.ObjectId;
  course: string;
  currentDay: number;
  completedDays: number[];
  streak: number;
  longestStreak: number;
  xp: number;
  rank: number;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  lastActivityAt: Date;
}

const buildProgress = (
  userId: mongoose.Types.ObjectId,
  course: string,
  problems: readonly any[],
  solvedCount: number,
  streak: number
): ProgressSeed => {
  const ordered = [...problems].sort((a, b) => a.day - b.day);
  const completedDays = ordered.slice(0, Math.min(solvedCount, COURSE_DURATION)).map((p) => p.day);
  const solved = ordered.slice(0, completedDays.length);

  let easySolved = 0;
  let mediumSolved = 0;
  let hardSolved = 0;
  let xp = 0;
  for (const p of solved) {
    const difficulty = (p.difficulty || 'easy').toLowerCase();
    if (difficulty === 'hard') hardSolved += 1;
    else if (difficulty === 'medium') mediumSolved += 1;
    else easySolved += 1;
    xp += XP_VALUES[difficulty] ?? 50;
  }

  return {
    userId,
    course,
    currentDay: completedDays.length,
    completedDays,
    streak,
    longestStreak: Math.max(streak, Math.round(streak * 1.4)),
    xp,
    rank: 0,
    totalSolved: completedDays.length,
    easySolved,
    mediumSolved,
    hardSolved,
    lastActivityAt: new Date(),
  };
};

// Course-completion progression: every course is enrolled, python is partway done.
const demoProgress: ProgressSeed[] = [
  buildProgress(demoUserId, 'python', allPythonChallenges, 12, 12),
  buildProgress(demoUserId, 'c', allCChallenges, 0, 0),
  buildProgress(demoUserId, 'cpp', allCppChallenges, 0, 0),
  buildProgress(demoUserId, 'java', allJavaChallenges, 0, 0),
  buildProgress(demoUserId, 'web', allWebChallenges, 0, 0),
  buildProgress(demoUserId, 'data-structure', allDSChallenges, 0, 0),
];

const demoAchievements = [
  { userId: demoUserId, type: 'first_steps', title: 'First Steps', description: 'Solved your first challenge', day: 1, xp: 50, imageUrl: '', unlockedAt: new Date('2025-01-02') },
];

async function seed(): Promise<void> {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Create every collection + index the app expects on the fresh cluster.
    console.log('Creating collections and indexes...');
    await Promise.all([
      User.init(),
      Challenge.init(),
      Progress.init(),
      Achievement.init(),
      Submission.init(),
      SocialPost.init(),
      GitHubConnection.init(),
      LinkedInConnection.init(),
    ]);
    // Legacy unique index on userId was replaced by the compound userId+course index.
    try {
      const progressCollection = Progress.collection;
      const indexes = await progressCollection.indexes();
      if (indexes.some((idx: any) => idx.name === 'userId_1')) {
        await progressCollection.dropIndex('userId_1');
        console.log('Dropped old userId_1 index on progresses collection');
      }
    } catch (e: any) {
      if (e.codeName !== 'IndexNotFound') {
        console.log('Index migration note:', e.message);
      }
    }
    const collections = (await mongoose.connection.db!.listCollections().toArray()).map((c) => c.name);
    console.log(`Collections ready: ${collections.sort().join(', ')}`);

    console.log('Clearing existing data...');
    await User.deleteMany({});
    await Challenge.deleteMany({});
    try { await Challenge.collection.dropIndex('day_1'); } catch {}
    await Progress.deleteMany({});
    await Achievement.deleteMany({});
    await Submission.deleteMany({});
    await SocialPost.deleteMany({});
    console.log('Cleared all existing data (no filler/leaderboard users)');

    console.log('Seeding challenges...');
    const allChallenges = COURSES.flatMap((c) => [...c.problems]);
    const createdChallenges = await Challenge.insertMany(allChallenges);
    console.log(`Created ${createdChallenges.length} challenges total`);
    for (const { course, problems } of COURSES) {
      console.log(`  ${course}: ${problems.length} problems (${COURSE_DURATION}-day course)`);
    }

    console.log('Seeding demo user...');
    await User.create(demoUser);
    console.log('Created demo user: Rohith');

    console.log('Seeding course progression...');
    await Progress.insertMany(demoProgress);
    console.log(`Created ${demoProgress.length} progress records (6 courses enrolled)`);

    console.log('Seeding achievements...');
    await Achievement.insertMany(demoAchievements);
    console.log(`Created ${demoAchievements.length} achievements`);

    console.log('');
    console.log('=== Seed Complete! ===');
    console.log(`  Users: 1`);
    console.log(`  Challenges: ${createdChallenges.length}`);
    console.log(`  Progress records: ${demoProgress.length}`);
    console.log('  Courses: Python, C, C++, Java, Web Engineering, Data Structures (60 days each)');
    console.log('  Python progression: day 1-12 completed');
    console.log('');
    console.log('Login: rohith@abtalks.dev / password123');
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  } finally {
    try {
      await mongoose.disconnect();
      console.log('Disconnected from MongoDB');
    } catch (disconnectError) {
      console.error('Error disconnecting:', disconnectError);
    }
  }
}

seed();
