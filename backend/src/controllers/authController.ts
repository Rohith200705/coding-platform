import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User';
import { env } from '../config/env';

const signToken = (userId: string): string => {
  return jwt.sign({ id: userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
};

const sendAuthResponse = (res: Response, user: IUser, statusCode = 200): void => {
  const token = signToken((user as any)._id.toString());
  res.status(statusCode).json({
    token,
    user: {
      _id: (user as any)._id,
      name: user.name,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      college: user.college,
      graduationYear: user.graduationYear,
      createdAt: user.createdAt,
    },
  });
};

export const register = async (req: Request, res: Response) => {
  try {
    const { name, username, email, password } = req.body;

    const existing = await User.findOne({
      $or: [{ email }, { username }],
    });

    if (existing) {
      const field = existing.email === email ? 'email' : 'username';
      res.status(409).json({ error: `${field} is already registered` });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      username,
      email,
      password: hashedPassword,
      avatar: '',
      bio: 'Participating in the ABTalks coding challenge!',
    });

    sendAuthResponse(res, user, 201);
  } catch (error: any) {
    if (error?.code === 11000) {
      res.status(409).json({ error: 'email or username is already registered' });
      return;
    }
    res.status(500).json({ error: error.message });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { identifier, password } = req.body;

    const user = await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    }).select('+password');

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (!user.password) {
      res.status(401).json({
        error: 'This account has no password set. Please use a demo/seed account or sign up.',
      });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    sendAuthResponse(res, user);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getMe = async (req: Request, res: Response) => {
  try {
    res.json({ user: req.user });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
