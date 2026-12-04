import dotenv from 'dotenv';
dotenv.config();

const mongodbUri = process.env.MONGODB_URI?.trim() || '';
const frontendUrl = process.env.FRONTEND_URL?.trim() || 'http://localhost:3000';

export const env = {
  PORT: parseInt(process.env.PORT || '5000'),
  MONGODB_URI: mongodbUri,
  FRONTEND_URL: frontendUrl,
  JUDGE0_URL: process.env.JUDGE0_URL || '',
  JUDGE0_API_KEY: process.env.JUDGE0_API_KEY || 'demo',
  GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID || '',
  GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET || '',
  GITHUB_REDIRECT_URI: process.env.GITHUB_REDIRECT_URI || 'http://localhost:3000/github/callback',
  LINKEDIN_CLIENT_ID: process.env.LINKEDIN_CLIENT_ID || '',
  LINKEDIN_CLIENT_SECRET: process.env.LINKEDIN_CLIENT_SECRET || '',
  LINKEDIN_REDIRECT_URI: process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:5000/api/linkedin/callback',
  LINKEDIN_MODE: process.env.LINKEDIN_MODE || 'demo',
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || 'defaultencryptionkey123456789012',
  // AI (OpenAI-compatible chat completions API - OpenRouter by default,
  // but any compatible provider works via AI_BASE_URL)
  AI_API_KEY: process.env.AI_API_KEY || process.env.GROK_API_KEY || '',
  AI_MODEL: process.env.AI_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free',
  AI_BASE_URL: process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1',
  JWT_SECRET: process.env.JWT_SECRET || 'abtalks_dev_jwt_secret_change_me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000',
};
