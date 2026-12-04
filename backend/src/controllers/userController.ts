import { Request, Response } from 'express';
import { User } from '../models/User';
import { requireUserId } from '../middleware/requireUserId';

export const getProfile = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    let user = await User.findById(userId);

    if (!user) {
      user = await User.create({
        _id: userId,
        name: 'Demo User',
        username: 'demouser',
        email: 'demo@abtalks.com',
        avatar: '',
        bio: 'Participating in the ABTalks 60-day coding challenge!',
      });
    }

    res.json({ user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateProfile = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const { name, bio, college, graduationYear, avatar } = req.body;

    const update: Record<string, any> = {};
    if (name !== undefined) update.name = name;
    if (bio !== undefined) update.bio = bio;
    if (college !== undefined) update.college = college;
    if (graduationYear !== undefined) update.graduationYear = graduationYear;
    if (avatar !== undefined) {
      if (avatar && !avatar.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Avatar must be a base64 data URI' });
      }
      update.avatar = avatar;
    }

    const user = await User.findByIdAndUpdate(userId, update, { new: true });
    res.json({ user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
