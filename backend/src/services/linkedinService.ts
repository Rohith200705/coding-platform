import axios from 'axios';
import { encrypt, decrypt } from '../utils/crypto';
import { LinkedInConnection } from '../models/LinkedInConnection';
import { generateAchievementImage } from './achievementImageService';

interface LinkedInConnectionResult {
  connected: boolean;
  token?: string;
  profileUrl?: string;
  connectedAt?: string;
  status?: string;
}

interface PublishResult {
  success: boolean;
  postId?: string;
  postUrl?: string;
  status: string;
  timestamp: string;
}

interface AchievementData {
  day: number;
  challengeTitle: string;
  difficulty: string;
  xpEarned: number;
  streak: number;
  totalXp: number;
  language: string;
}

const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID || 'demo';
const LINKEDIN_CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET || '';
const LINKEDIN_API_URL = 'https://api.linkedin.com/v2';

function isDemoMode(): boolean {
  return !LINKEDIN_CLIENT_ID || LINKEDIN_CLIENT_ID === 'demo' || LINKEDIN_CLIENT_ID.startsWith('your_');
}

export const connectUser = async (
  userId: string,
  code: string
): Promise<LinkedInConnectionResult> => {
  if (isDemoMode()) {
    const connectionData = {
      connected: true,
      token: encrypt('demo_linkedin_token_' + userId),
      profileUrl: 'https://linkedin.com/in/demo-user-' + userId.slice(-6),
      connectedAt: new Date().toISOString(),
      status: 'demo_connected',
    };

    // Persist to DB
    try {
      await LinkedInConnection.findOneAndUpdate(
        { userId },
        {
          userId,
          linkedinUserId: 'demo_' + userId.slice(-6),
          username: 'demo-user',
          profileUrl: connectionData.profileUrl,
          encryptedAccessToken: connectionData.token,
          connectedAt: new Date(),
        },
        { upsert: true, new: true }
      );
    } catch (e) {
      // DB may not be available in demo
    }

    return connectionData;
  }

  try {
    const tokenResponse = await axios.post('https://www.linkedin.com/oauth/v2/accessToken', null, {
      params: {
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:5000/api/linkedin/callback',
        client_id: LINKEDIN_CLIENT_ID,
        client_secret: LINKEDIN_CLIENT_SECRET,
      },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    const accessToken = tokenResponse.data.access_token;

    const profileResponse = await axios.get(LINKEDIN_API_URL + '/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken },
    });

    const profileData = profileResponse.data;
    const encryptedToken = encrypt(accessToken);

    // Persist to DB
    await LinkedInConnection.findOneAndUpdate(
      { userId },
      {
        userId,
        linkedinUserId: profileData.sub,
        username: profileData.name || profileData.preferred_username,
        profileUrl: 'https://linkedin.com/in/' + profileData.sub,
        encryptedAccessToken: encryptedToken,
        connectedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    return {
      connected: true,
      token: encryptedToken,
      profileUrl: 'https://linkedin.com/in/' + profileData.sub,
      connectedAt: new Date().toISOString(),
      status: 'connected',
    };
  } catch (error: any) {
    throw new Error('LinkedIn connection failed: ' + error.message);
  }
};

export const getTokenForUser = async (userId: string): Promise<string> => {
  const connection = await LinkedInConnection.findOne({ userId });
  if (!connection || !connection.encryptedAccessToken) {
    throw new Error('LinkedIn not connected for this user');
  }
  return decrypt(connection.encryptedAccessToken);
};

export const publishAchievement = async (
  userId: string,
  achievementData: AchievementData
): Promise<PublishResult> => {
  if (isDemoMode()) {
    // Generate achievement image even in demo mode
    let imageUrl: string | undefined;
    try {
      const imageBuffer = await generateAchievementImage({
        ...achievementData,
        achievementTitle: 'Challenge Completed',
      });
      // In demo, we just log that the image was generated
      console.log('[Demo] Achievement image generated, size:', imageBuffer.length, 'bytes');
    } catch (e) {
      console.log('[Demo] Achievement image generation skipped');
    }

    return {
      success: true,
      postId: 'demo_post_' + Math.random().toString(36).substring(2, 10),
      postUrl: 'https://linkedin.com/feed/update/demo-post-' + userId.slice(-6),
      status: 'demo_published',
      timestamp: new Date().toISOString(),
    };
  }

  try {
    const token = await getTokenForUser(userId);
    const postContent = generatePostContent(achievementData);

    // Generate achievement image
    let imageBuffer: Buffer | undefined;
    try {
      imageBuffer = await generateAchievementImage({
        ...achievementData,
        achievementTitle: 'Challenge Completed',
      });
    } catch (e) {
      console.log('Achievement image generation failed, posting without image');
    }

    // Use LinkedIn Posts API (v2) instead of deprecated UGC Posts
    const postResponse = await axios.post(
      LINKEDIN_API_URL + '/posts',
      {
        author: 'urn:li:person:' + userId,
        commentary: {
          text: postContent,
        },
        visibility: 'PUBLIC',
        distribution: {
          feedDistribution: 'MAIN_FEED',
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        categories: [],
      },
      {
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0',
        },
      }
    );

    return {
      success: true,
      postId: postResponse.data.id,
      postUrl: 'https://linkedin.com/feed/update/' + postResponse.data.id,
      status: 'published',
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    throw new Error('LinkedIn publish failed: ' + error.message);
  }
};

export const getLinkedInStatus = async (userId: string): Promise<LinkedInConnectionResult> => {
  if (isDemoMode()) {
    // Check if we have a persisted demo connection
    try {
      const conn = await LinkedInConnection.findOne({ userId });
      if (conn && conn.encryptedAccessToken) {
        return {
          connected: true,
          profileUrl: conn.profileUrl,
          connectedAt: conn.connectedAt?.toISOString(),
          status: 'demo_connected',
        };
      }
    } catch (e) {
      // DB not available
    }

    return {
      connected: true,
      profileUrl: 'https://linkedin.com/in/demo-user-' + userId.slice(-6),
      connectedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'demo_connected',
    };
  }

  // Check DB for real connection
  const conn = await LinkedInConnection.findOne({ userId });
  if (conn && conn.encryptedAccessToken) {
    return {
      connected: true,
      profileUrl: conn.profileUrl,
      connectedAt: conn.connectedAt?.toISOString(),
      status: 'connected',
    };
  }

  return { connected: false, status: 'not_connected' };
};

export const disconnectUser = async (userId: string): Promise<void> => {
  await LinkedInConnection.deleteOne({ userId });
};

export const generatePostContent = (achievementData: AchievementData): string => {
  const { day, challengeTitle, difficulty, xpEarned, streak, totalXp, language } = achievementData;

  const difficultyEmoji = difficulty === 'easy' ? '🟢' : difficulty === 'medium' ? '🟡' : '🔴';
  const streakMessage = streak >= 7 ? ' (Week streak!)' : streak >= 30 ? ' (Month streak!)' : '';

  return [
    'Day ' + day + ' of #ABTalks 60-Day Coding Challenge completed!',
    '',
    'Solved: ' + challengeTitle,
    'Language: ' + language,
    'Difficulty: ' + difficultyEmoji + ' ' + difficulty.charAt(0).toUpperCase() + difficulty.slice(1),
    '',
    'Stats:',
    '- XP Earned: +' + xpEarned,
    '- Total XP: ' + totalXp,
    '- Current Streak: ' + streak + ' days' + streakMessage,
    '',
    'Consistency is key! Each day brings new challenges and growth.',
    '',
    '#100DaysOfCode #CodingChallenge #Programming #' + language.charAt(0).toUpperCase() + language.slice(1),
  ].join('\n');
};
