import { Request, Response } from 'express';
import { Challenge } from '../models/Challenge';

export const getChallenges = async (req: Request, res: Response) => {
  try {
    const { difficulty, topic, search, course, level } = req.query;
    const filter: any = {};

    if (difficulty) filter.difficulty = difficulty;
    if (course) filter.course = course;
    if (level) filter.level = parseInt(String(level), 10);
    if (topic) filter.topics = { $in: [topic] };
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const challenges = await Challenge.find(filter).sort({ course: 1, level: 1, day: 1 });
    res.json({ challenges, total: challenges.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getCourses = async (req: Request, res: Response) => {
  try {
    const challenges = await Challenge.find({}).sort({ course: 1, day: 1 });

    const courseMap: Record<string, any> = {};
    const courseNames: Record<string, string> = {
      python: 'Python',
      c: 'C',
      cpp: 'C++',
      java: 'Java',
      web: 'Web Engineering',
      'data-structure': 'Data Structures',
    };

    for (const ch of challenges) {
      const c = ch.course || 'python';
      if (!courseMap[c]) {
        courseMap[c] = {
          course: c,
          name: courseNames[c] || c,
          totalDays: 0,
          days: [],
        };
      }
      courseMap[c].days.push({
        day: ch.day,
        difficulty: ch.difficulty,
        title: ch.title,
        topics: ch.topics,
      });
      courseMap[c].totalDays = courseMap[c].days.length;
    }

    const courses = Object.values(courseMap).sort((a, b) => a.course.localeCompare(b.course));
    res.json({ courses });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getChallengeById = async (req: Request, res: Response) => {
  try {
    const challenge = await Challenge.findById(req.params.id);
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }
    res.json({ challenge });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getChallengeByDay = async (req: Request, res: Response) => {
  try {
    const day = parseInt(String(req.params.day), 10);
    if (isNaN(day)) {
      return res.status(400).json({ error: 'Invalid day parameter' });
    }

    const { course, difficulty } = req.query;
    const filter: any = { day };
    if (course) filter.course = course;
    if (difficulty) filter.difficulty = difficulty;

    const challenge = await Challenge.findOne(filter);
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found for day ' + day });
    }
    res.json({ challenge });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
