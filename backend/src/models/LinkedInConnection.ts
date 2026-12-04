import mongoose from 'mongoose';

export interface ILinkedInConnection {
  userId: mongoose.Types.ObjectId;
  linkedinUserId?: string;
  username?: string;
  profileUrl?: string;
  encryptedAccessToken?: string;
  connectedAt?: Date;
  lastSyncAt?: Date;
}

const linkedInConnectionSchema = new mongoose.Schema<ILinkedInConnection>({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  linkedinUserId: {
    type: String,
  },
  username: {
    type: String,
  },
  profileUrl: {
    type: String,
  },
  encryptedAccessToken: {
    type: String,
  },
  connectedAt: {
    type: Date,
  },
  lastSyncAt: {
    type: Date,
  },
});

export const LinkedInConnection = mongoose.models.LinkedInConnection || mongoose.model<ILinkedInConnection>('LinkedInConnection', linkedInConnectionSchema);
