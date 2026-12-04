import { Request, Response } from 'express';
import { getOrCreateProgress, getEnrolledCourses } from '../services/progressService';
import { requireUserId } from '../middleware/requireUserId';

const VALID_COURSES = ['python', 'c', 'cpp', 'java', 'web', 'data-structure'];

export const getProgress = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const course = (req.query.course as string) || 'python';
    const progress = await getOrCreateProgress(userId, course);
    res.json({ progress });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getEnrolled = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const enrollments = await getEnrolledCourses(userId);
    res.json({ enrollments });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const enrollCourse = async (req: Request, res: Response) => {
  try {
    const userId = requireUserId(req);
    const { course } = req.body;
    if (!course || !VALID_COURSES.includes(course)) {
      return res.status(400).json({ error: `Invalid course. Must be one of: ${VALID_COURSES.join(', ')}` });
    }
    const progress = await getOrCreateProgress(userId, course);
    res.json({ progress });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
