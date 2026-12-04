import axios from 'axios';
import { encrypt, decrypt } from '../utils/crypto';
import { slugify } from '../utils/helpers';
import { GitHubConnection } from '../models/GitHubConnection';

const GITHUB_API = 'https://api.github.com';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';

interface ConnectionResult {
  connected: boolean;
  token?: string;
  repoUrl?: string;
  repoName?: string;
  connectedAt?: string;
}

interface CommitInfo {
  commitSha: string;
  commitUrl: string;
  fileName: string;
  message: string;
  timestamp: string;
}

interface ReadmeResult {
  updated: boolean;
  timestamp: string;
  commitSha: string;
}

function getConfig() {
  const clientId = process.env.GITHUB_CLIENT_ID || '';
  const clientSecret = process.env.GITHUB_CLIENT_SECRET || '';
  const isDemo = !clientId || clientId === 'demo' || clientId.startsWith('your_');
  return { clientId, clientSecret, isDemo };
}

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function getCredentials(userId: string) {
  const conn = await GitHubConnection.findOne({ userId });
  if (!conn) throw new Error('GitHub not connected');
  return {
    token: decrypt(conn.encryptedAccessToken),
    username: conn.username,
    repoName: conn.repositoryName,
    repoUrl: conn.repositoryUrl,
  };
}

function demoResult(userId: string): ConnectionResult {
  const repoName = `abtalks-${userId.slice(-8)}`;
  return {
    connected: true,
    token: encrypt(`demo_token_${userId}`),
    repoUrl: `https://github.com/demo-user/${repoName}`,
    repoName,
    connectedAt: new Date().toISOString(),
  };
}

export const buildAuthUrl = (userId: string, redirectUri: string): string => {
  const { clientId, isDemo } = getConfig();
  if (isDemo) return `${redirectUri}/github/callback?code=demo_code_${userId}`;
  return `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=repo,user`;
};

export const connectUser = async (userId: string, code: string): Promise<ConnectionResult> => {
  const { clientId, clientSecret, isDemo } = getConfig();

  if (isDemo) {
    const result = demoResult(userId);
    await GitHubConnection.findOneAndUpdate(
      { userId },
      {
        userId,
        githubUserId: 0,
        username: 'demo-user',
        repositoryName: result.repoName,
        repositoryUrl: result.repoUrl,
        encryptedAccessToken: result.token,
        connectedAt: new Date(),
      },
      { upsert: true }
    );
    return result;
  }

  const { data: tokenData } = await axios.post(GITHUB_TOKEN_URL, {
    client_id: clientId,
    client_secret: clientSecret,
    code,
  }, { headers: { Accept: 'application/json' } });

  if (tokenData.error) {
    throw new Error(`GitHub token error: ${tokenData.error} - ${tokenData.error_description || 'No details'}`);
  }

  const accessToken = tokenData.access_token;
  if (!accessToken) throw new Error('Failed to obtain GitHub access token: ' + JSON.stringify(tokenData));

  const { data: ghUser } = await axios.get(`${GITHUB_API}/user`, {
    headers: authHeader(accessToken),
  });

  const username = ghUser.login as string;
  const githubUserId = ghUser.id as number;
  const repoName = `abtalks-${userId.slice(-8)}`;

  let repoUrl: string;
  try {
    const { data: existing } = await axios.get(`${GITHUB_API}/repos/${username}/${repoName}`, {
      headers: authHeader(accessToken),
    });
    repoUrl = existing.html_url;
  } catch {
    const { data: newRepo } = await axios.post(`${GITHUB_API}/user/repos`, {
      name: repoName,
      description: 'ABTalks 60-day coding challenge solutions',
      auto_init: true,
      private: false,
    }, { headers: authHeader(accessToken) });
    repoUrl = newRepo.html_url;
  }

  const encryptedToken = encrypt(accessToken);

  await GitHubConnection.findOneAndUpdate(
    { userId },
    {
      userId,
      githubUserId,
      username,
      repositoryName: repoName,
      repositoryUrl: repoUrl,
      encryptedAccessToken: encryptedToken,
      connectedAt: new Date(),
      lastSyncAt: new Date(),
    },
    { upsert: true }
  );

  return {
    connected: true,
    token: encryptedToken,
    repoUrl,
    repoName,
    connectedAt: new Date().toISOString(),
  };
};

export const getGitHubStatus = async (userId: string): Promise<ConnectionResult> => {
  const { isDemo } = getConfig();

  if (isDemo) {
    try {
      const conn = await GitHubConnection.findOne({ userId });
      if (conn) {
        return {
          connected: true,
          repoUrl: conn.repositoryUrl,
          repoName: conn.repositoryName,
          connectedAt: conn.connectedAt?.toISOString(),
        };
      }
    } catch { /* DB unavailable in demo */ }
    return demoResult(userId);
  }

  const conn = await GitHubConnection.findOne({ userId });
  if (conn?.encryptedAccessToken) {
    return {
      connected: true,
      repoUrl: conn.repositoryUrl,
      repoName: conn.repositoryName,
      connectedAt: conn.connectedAt?.toISOString(),
    };
  }
  return { connected: false };
};

export const disconnectUser = async (userId: string): Promise<void> => {
  await GitHubConnection.deleteOne({ userId });
};

export const commitSolution = async (
  userId: string,
  day: number,
  challengeTitle: string,
  code: string,
  language: string
): Promise<CommitInfo> => {
  const { isDemo } = getConfig();
  const ext = language === 'javascript' ? 'js' : language === 'python' ? 'py' : language;
  const fileName = `day-${day}/${slugify(challengeTitle)}.${ext}`;
  const message = `Day ${day}: ${challengeTitle} solution in ${language}`;

  if (isDemo) {
    return {
      commitSha: `demo_${Math.random().toString(36).substring(2, 10)}`,
      commitUrl: 'https://github.com/demo-user/abtalks-demo/commit/demo123abc',
      fileName,
      message,
      timestamp: new Date().toISOString(),
    };
  }

  const { token, username, repoName } = await getCredentials(userId);
  const content = Buffer.from(code).toString('base64');

  const { data } = await axios.put(
    `${GITHUB_API}/repos/${username}/${repoName}/contents/${fileName}`,
    { message, content },
    { headers: authHeader(token) }
  );

  await GitHubConnection.findOneAndUpdate(
    { userId },
    { lastSyncAt: new Date() }
  );

  return {
    commitSha: data.commit.sha,
    commitUrl: data.commit.html_url,
    fileName,
    message,
    timestamp: new Date().toISOString(),
  };
};

export const updateReadme = async (
  userId: string,
  progress: {
    completedDays: number[];
    totalXp: number;
    currentStreak: number;
    longestStreak: number;
    easyCount: number;
    mediumCount: number;
    hardCount: number;
  }
): Promise<ReadmeResult> => {
  const { isDemo } = getConfig();

  if (isDemo) {
    return {
      updated: true,
      timestamp: new Date().toISOString(),
      commitSha: `demo_readme_${Math.random().toString(36).substring(2, 10)}`,
    };
  }

  const { token, username, repoName } = await getCredentials(userId);

  const lines = [
    '# ABTalks 60-Day Coding Challenge',
    '',
    `## Progress: ${progress.completedDays.length}/60 days completed`,
    '',
    '### Stats',
    `- Total XP: ${progress.totalXp}`,
    `- Current Streak: ${progress.currentStreak} days`,
    `- Longest Streak: ${progress.longestStreak} days`,
    '',
    '### Completed Days',
    ...progress.completedDays.map(d => `- Day ${d}`),
    '',
    '### Difficulty Distribution',
    `- Easy: ${progress.easyCount}`,
    `- Medium: ${progress.mediumCount}`,
    `- Hard: ${progress.hardCount}`,
    '',
    '---',
    `*Generated by ABTalks on ${new Date().toISOString()}*`,
  ];

  const encodedContent = Buffer.from(lines.join('\n')).toString('base64');

  let sha = '';
  try {
    const { data: existing } = await axios.get(
      `${GITHUB_API}/repos/${username}/${repoName}/contents/README.md`,
      { headers: authHeader(token) }
    );
    sha = existing.sha;
  } catch { /* file doesn't exist yet */ }

  const payload: Record<string, any> = {
    message: 'Update README with latest progress',
    content: encodedContent,
  };
  if (sha) payload.sha = sha;

  const { data } = await axios.put(
    `${GITHUB_API}/repos/${username}/${repoName}/contents/README.md`,
    payload,
    { headers: authHeader(token) }
  );

  return {
    updated: true,
    timestamp: new Date().toISOString(),
    commitSha: data.commit.sha,
  };
};
