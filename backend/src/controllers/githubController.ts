import { Request, Response } from 'express';
import { z } from 'zod';
import * as githubService from '../services/githubService';
import { env } from '../config/env';
import { requireUserId } from '../middleware/requireUserId';

export const connectGitHub = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const url = githubService.buildAuthUrl(userId, env.GITHUB_REDIRECT_URI);
    res.json({ url, mode: env.GITHUB_CLIENT_ID === 'demo' || !env.GITHUB_CLIENT_ID ? 'demo' : 'real' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const handleCallback = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const code = req.query.code as string;
    if (!code) return res.status(400).json({ error: 'Authorization code required' });

    const result = await githubService.connectUser(userId, code);
    res.json({ connection: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getGitHubStatus = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const status = await githubService.getGitHubStatus(userId);
    res.json({ status });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

const commitSchema = z.object({
  day: z.number().min(1),
  challengeTitle: z.string().min(1),
  code: z.string().min(1),
  language: z.string().min(1),
});

export const commitSolution = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const parsed = commitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.errors });
    }
    const result = await githubService.commitSolution(userId, parsed.data.day, parsed.data.challengeTitle, parsed.data.code, parsed.data.language);
    res.json({ commit: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const disconnectGitHub = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    await githubService.disconnectUser(userId);
    res.json({ disconnected: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
