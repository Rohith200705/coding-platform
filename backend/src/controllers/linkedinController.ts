import { Request, Response } from 'express';
import { z } from 'zod';
import * as linkedinService from '../services/linkedinService';
import { env } from '../config/env';
import { LinkedInConnection } from '../models/LinkedInConnection';
import { requireUserId } from '../middleware/requireUserId';

export const connectLinkedIn = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);

    if (env.LINKEDIN_CLIENT_ID === 'demo' || !env.LINKEDIN_CLIENT_ID || env.LINKEDIN_CLIENT_ID.startsWith('your_')) {
      const demoUrl =
        env.FRONTEND_URL + '/linkedin/callback?code=demo_code_' + userId;
      res.json({ url: demoUrl, mode: 'demo' });
      return;
    }

    const state = Buffer.from(JSON.stringify({ userId })).toString('base64');
    const authUrl =
      'https://www.linkedin.com/oauth/v2/authorization' +
      '?response_type=code' +
      '&client_id=' +
      env.LINKEDIN_CLIENT_ID +
      '&redirect_uri=' +
      encodeURIComponent(env.LINKEDIN_REDIRECT_URI) +
      '&scope=openid%20profile%20w_member_social' +
      '&state=' + state;

    res.json({ url: authUrl, mode: 'real' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const handleCallback = async (req: Request, res: Response) => {
  try {
    const code = req.query.code as string;
    const stateStr = req.query.state as string;
    if (!code) {
      return res.status(400).json({ error: 'Authorization code required' });
    }

    let userId: string;
    if (stateStr) {
      try {
        const state = JSON.parse(Buffer.from(stateStr, 'base64').toString());
        userId = state.userId;
      } catch {
        return res.status(400).json({ error: 'Invalid state parameter' });
      }
    } else {
      return res.status(400).json({ error: 'State parameter required' });
    }

    const result = await linkedinService.connectUser(userId, code);
    res.redirect(env.FRONTEND_URL + '/profile?linkedin=connected');
  } catch (error: any) {
    res.redirect(env.FRONTEND_URL + '/profile?linkedin=error');
  }
};

const publishSchema = z.object({
  day: z.number().optional().default(1),
  challengeTitle: z.string().optional().default('My Solution'),
  difficulty: z.string().optional().default('easy'),
  language: z.string().optional().default('javascript'),
  xpEarned: z.number().optional().default(0),
  streak: z.number().optional().default(0),
  totalXp: z.number().optional().default(0),
});

export const publishPost = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const parsed = publishSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.errors,
      });
    }

    const { day, challengeTitle, difficulty, language, xpEarned, streak, totalXp } = parsed.data;

    const result = await linkedinService.publishAchievement(userId, {
      day,
      challengeTitle,
      difficulty,
      xpEarned,
      streak,
      totalXp,
      language,
    });

    res.json({ post: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getLinkedInStatus = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const status = await linkedinService.getLinkedInStatus(userId);
    res.json({ status });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const disconnectLinkedIn = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    await linkedinService.disconnectUser(userId);
    res.json({ disconnected: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

const shareSchema = z.object({
  title: z.string().min(1),
  text: z.string().min(1),
});

export const sharePost = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const parsed = shareSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.errors });
    }

    const { title, text } = parsed.data;
    const result = await linkedinService.publishAchievement(userId, {
      day: 0,
      challengeTitle: title,
      difficulty: 'easy',
      xpEarned: 0,
      streak: 0,
      totalXp: 0,
      language: 'text',
    });

    res.json({ post: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
