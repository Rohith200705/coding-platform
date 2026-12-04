import mongoose from 'mongoose';

export interface IProgress {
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
  lastActivityAt?: Date;
}

const progressSchema = new mongoose.Schema<IProgress>({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  course: {
    type: String,
    required: true,
    default: 'python',
  },
  currentDay: {
    type: Number,
    default: 0,
  },
  completedDays: {
    type: [Number],
    default: [],
  },
  streak: {
    type: Number,
    default: 0,
  },
  longestStreak: {
    type: Number,
    default: 0,
  },
  xp: {
    type: Number,
    default: 0,
  },
  rank: {
    type: Number,
    default: 0,
  },
  totalSolved: {
    type: Number,
    default: 0,
  },
  easySolved: {
    type: Number,
    default: 0,
  },
  mediumSolved: {
    type: Number,
    default: 0,
  },
  hardSolved: {
    type: Number,
    default: 0,
  },
  lastActivityAt: {
    type: Date,
  },
});

progressSchema.index({ userId: 1, course: 1 }, { unique: true });

export const Progress = mongoose.models.Progress || mongoose.model<IProgress>('Progress', progressSchema);
