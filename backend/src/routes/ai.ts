import { Router, Request, Response } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth';
import { Challenge } from '../models/Challenge';
import {
  debugAssistant,
  progressiveHint,
  AiUnavailableError,
} from '../services/aiService';

const router = Router();

// AI calls cost money - keep these much tighter than the code-execution limit.
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many AI requests, please try again later.', status: 429 },
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(aiLimiter, requireAuth);

const debugSchema = z.object({
  challengeId: z.string().min(1),
  language: z.string().min(1),
  code: z.string().min(1, 'Code is required'),
  input: z.string().max(20000).optional().default(''),
  expected: z.string().max(20000).optional().default(''),
  actual: z.string().max(20000).optional().default(''),
});

router.post('/debug', async (req: Request, res: Response) => {
  const parsed = debugSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation failed', details: parsed.error.errors });
  }

  try {
    const challenge = await Challenge.findById(parsed.data.challengeId).lean();
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }
    const c = challenge as any;

    const explanation = await debugAssistant({
      course: c.course,
      title: c.title,
      description: c.description,
      language: parsed.data.language,
      code: parsed.data.code,
      input: parsed.data.input,
      expected: parsed.data.expected,
      actual: parsed.data.actual,
    });

    res.json({ explanation });
  } catch (error: any) {
    if (error instanceof AiUnavailableError) {
      return res.status(503).json({ error: error.message });
    }
    res.status(500).json({ error: error.message || 'AI request failed' });
  }
});

const hintSchema = z.object({
  challengeId: z.string().min(1),
  language: z.string().min(1),
  code: z.string().max(50000).optional().default(''),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

router.post('/hint', async (req: Request, res: Response) => {
  const parsed = hintSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation failed', details: parsed.error.errors });
  }

  try {
    const challenge = await Challenge.findById(parsed.data.challengeId).lean();
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }
    const c = challenge as any;

    const hint = await progressiveHint({
      course: c.course,
      title: c.title,
      description: c.description,
      tutorial: c.tutorial || '',
      language: parsed.data.language,
      code: parsed.data.code,
      level: parsed.data.level,
    });

    res.json({ hint, level: parsed.data.level });
  } catch (error: any) {
    if (error instanceof AiUnavailableError) {
      return res.status(503).json({ error: error.message });
    }
    res.status(500).json({ error: error.message || 'AI request failed' });
  }
});

export default router;
