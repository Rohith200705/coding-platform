import { Request, Response } from 'express';
import { z } from 'zod';
import { Challenge } from '../models/Challenge';
import { runExecution, runConsole } from '../services/codeExecutionService';
import { generateExecutionTrace } from '../services/visualizationService';

const runCodeSchema = z.object({
  code: z.string().min(1, 'Code is required'),
  language: z.string().min(1, 'Language is required'),
  challengeId: z.string().min(1, 'Challenge ID is required'),
});

const visualizeSchema = z.object({
  code: z.string().min(1, 'Code is required'),
  language: z.string().min(1, 'Language is required'),
  challengeSlug: z.string().min(1, 'Challenge slug is required'),
});

const consoleSchema = z.object({
  code: z.string().min(1, 'Code is required'),
  language: z.string().min(1, 'Language is required'),
  input: z.string().max(100000, 'Input is too large').optional().default(''),
});

export const runCodeConsole = async (req: Request, res: Response) => {
  try {
    const parsed = consoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.errors,
      });
    }

    const { code, language, input } = parsed.data;
    const result = await runConsole(code, language, input);
    res.json({ result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const runCode = async (req: Request, res: Response) => {
  try {
    const parsed = runCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.errors,
      });
    }

    const { code, language, challengeId } = parsed.data;

    const challenge = await Challenge.findById(challengeId);
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    const testCases = challenge.testCases.map((tc: any) => ({
      input: tc.input,
      expected: tc.expectedOutput,
    }));

    const result = await runExecution(
      code,
      language,
      testCases,
      (challenge as any).course,
    );

    res.json({ result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const visualizeCode = async (req: Request, res: Response) => {
  try {
    const parsed = visualizeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.errors,
      });
    }

    const { code, language, challengeSlug } = parsed.data;
    if (!['python', 'c', 'cpp', 'java'].includes(language)) {
      return res.status(400).json({
        error: 'Step-by-step execution visualization currently supports Python, C, C++ and Java.',
      });
    }

    const challenge = await Challenge.findOne({ slug: challengeSlug }).select('testCases');
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    const result = await generateExecutionTrace(
      code,
      language,
      challenge.testCases[0]?.input ?? ''
    );

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
