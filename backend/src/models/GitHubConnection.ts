import mongoose from 'mongoose';

export interface IGitHubConnection {
  userId: mongoose.Types.ObjectId;
  githubUserId: number;
  username: string;
  repositoryName: string;
  repositoryUrl: string;
  encryptedAccessToken: string;
  connectedAt: Date;
  lastSyncAt: Date;
}

const gitHubConnectionSchema = new mongoose.Schema<IGitHubConnection>({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  githubUserId: {
    type: Number,
    required: true,
  },
  username: {
    type: String,
    required: true,
  },
  repositoryName: {
    type: String,
    required: true,
  },
  repositoryUrl: {
    type: String,
    required: true,
  },
  encryptedAccessToken: {
    type: String,
    required: true,
  },
  connectedAt: {
    type: Date,
    default: Date.now,
  },
  lastSyncAt: {
    type: Date,
    default: Date.now,
  },
});

export const GitHubConnection = mongoose.models.GitHubConnection ||
  mongoose.model<IGitHubConnection>('GitHubConnection', gitHubConnectionSchema);
