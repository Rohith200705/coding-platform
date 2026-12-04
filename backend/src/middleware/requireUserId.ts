import { Request, Response } from 'express';

export const requireUserId = (req: Request): string => {
  return req.user!._id!.toString();
};
