import mongoose from 'mongoose';

export interface IExample {
  input: string;
  output: string;
  explanation: string;
}

export interface IStarterCode {
  python?: string;
  c?: string;
  cpp?: string;
  java?: string;
  html?: string;
  css?: string;
  javascript?: string;
  react?: string;
  typescript?: string;
}

export interface ITestCase {
  input: string;
  expectedOutput: string;
}

export interface IChallenge {
  day: number;
  title: string;
  slug: string;
  course: string;
  difficulty: 'easy' | 'medium' | 'hard';
  level: number;
  topics: string[];
  folder?: string;
  description: string;
  tutorial: string;
  inputDescription: string;
  outputDescription: string;
  examples: IExample[];
  constraints: string[];
  starterCode: IStarterCode;
  testCases: ITestCase[];
  solvedPercentage: number;
  order: number;
}

const challengeSchema = new mongoose.Schema<IChallenge>({
  day: {
    type: Number,
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
  },
  slug: {
    type: String,
    required: true,
    unique: true,
  },
  course: {
    type: String,
    required: true,
    default: 'python',
  },
  difficulty: {
    type: String,
    required: true,
    enum: ['easy', 'medium', 'hard'],
  },
  level: {
    type: Number,
    required: true,
  },
  topics: [String],
  folder: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    required: true,
  },
  tutorial: {
    type: String,
    default: '',
  },
  inputDescription: {
    type: String,
    default: '',
  },
  outputDescription: {
    type: String,
    default: '',
  },
  examples: [
    {
      input: String,
      output: String,
      explanation: String,
    },
  ],
  constraints: [String],
  starterCode: {
    type: Map,
    of: String,
    default: {},
  },
  testCases: [
    {
      input: String,
      expectedOutput: String,
    },
  ],
  solvedPercentage: {
    type: Number,
    default: 0,
  },
  order: {
    type: Number,
    default: 0,
  },
});

export const Challenge = mongoose.models.Challenge || mongoose.model<IChallenge>('Challenge', challengeSchema);
