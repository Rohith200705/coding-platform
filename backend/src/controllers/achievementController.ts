import { Request, Response } from 'express';
import { Achievement } from '../models/Achievement';
import { requireUserId } from '../middleware/requireUserId';

export const getAchievements = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const achievements = await Achievement.find({ userId }).sort({
      unlockedAt: -1,
    });

    res.json({ achievements });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
