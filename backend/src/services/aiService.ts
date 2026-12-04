import { env } from '../config/env';

/**
 * AI service backed by an OpenAI-compatible chat completions API
 * (OpenRouter by default; see AI_BASE_URL / AI_MODEL in .env).
 *
 * Two features:
 *  - debugAssistant: explains why a submitted solution failed its test cases
 *  - progressiveHint: returns a level 1-3 hint without revealing the solution
 *
 * Pointing AI_BASE_URL at any other OpenAI-compatible endpoint (OpenAI,
 * xAI Grok, local Ollama) makes both features work unchanged.
 */

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiUnavailableError';
  }
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
}

const REQUEST_TIMEOUT_MS = 45000;

async function chatCompletion(
  messages: ChatMessage[],
  options: ChatOptions = {},
): Promise<string> {
  const apiKey = env.AI_API_KEY.trim();
  if (!apiKey) {
    throw new AiUnavailableError(
      'AI is not configured. Set AI_API_KEY in the backend .env file.',
    );
  }

  const url = `${env.AI_BASE_URL.replace(/\/$/, '')}/chat/completions`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
        messages,
        temperature: options.temperature ?? 0.3,
        max_tokens: options.maxTokens ?? 700,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error: any) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new AiUnavailableError('AI request timed out. Please try again.');
    }
    throw new AiUnavailableError(
      `Could not reach the AI service: ${error?.message || 'network error'}`,
    );
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    let detail = body.slice(0, 300);
    try {
      const parsed = JSON.parse(body);
      detail = parsed?.error?.message || parsed?.message || parsed?.error || detail;
    } catch {
      /* keep raw body */
    }
    if (response.status === 401 || response.status === 400) {
      throw new AiUnavailableError(
        `The AI API rejected the configured credentials (${response.status}): ${detail}`,
      );
    }
    throw new AiUnavailableError(
      `AI service returned ${response.status}: ${detail}`,
    );
  }

  const data = (await response.json().catch(() => null)) as any;
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new AiUnavailableError('AI service returned an empty response.');
  }
  return content.trim();
}

function clip(text: string | undefined, max: number): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}\n...[truncated]` : text;
}

export interface DebugRequest {
  course: string;
  title: string;
  description: string;
  language: string;
  code: string;
  input: string;
  expected: string;
  actual: string;
}

/**
 * Explain a single failing test case. Deliberately refuses to hand over a
 * complete rewritten solution - it points at the likely cause instead.
 */
export const debugAssistant = async (req: DebugRequest): Promise<string> => {
  const system: ChatMessage = {
    role: 'system',
    content:
      'You are a patient programming tutor inside a coding-practice platform. ' +
      'You explain why a learner solution failed, in at most 4 short sentences. ' +
      'Identify the most likely cause and, if the mistake is on a specific line, name that line. ' +
      'Never write out a complete corrected program; give direction, not the answer. ' +
      'Use plain text only - no markdown headers, no code blocks longer than one line.',
  };

  const user: ChatMessage = {
    role: 'user',
    content: [
      `Problem: ${req.title}`,
      `Course: ${req.course}`,
      `Description: ${clip(req.description, 1500)}`,
      `Language: ${req.language}`,
      '',
      'Learner code:',
      '```' + req.language,
      clip(req.code, 4000),
      '```',
      '',
      `Test input: ${clip(req.input, 500) || '(none)'}`,
      `Expected output: ${clip(req.expected, 500)}`,
      `Actual output: ${clip(req.actual, 500)}`,
      '',
      'Explain why the actual output differs from what was expected.',
    ].join('\n'),
  };

  return chatCompletion([system, user], { temperature: 0.2, maxTokens: 500 });
};

export interface HintRequest {
  course: string;
  title: string;
  description: string;
  tutorial: string;
  language: string;
  code: string;
  level: 1 | 2 | 3;
}

const HINT_LEVELS: Record<number, string> = {
  1: 'Level 1 (gentle): point out the general approach or data structure to consider. Do not mention specific lines of code.',
  2: 'Level 2 (focused): identify which part of their existing code is on the wrong track and what it should be doing instead.',
  3: 'Level 3 (near-solution): describe the exact algorithmic steps needed, but still do not paste a complete working program.',
};

/**
 * Progressive hints. Level 1 is vaguest, level 3 is closest to the answer,
 * so learners can choose how much help they take.
 */
export const progressiveHint = async (req: HintRequest): Promise<string> => {
  const system: ChatMessage = {
    role: 'system',
    content:
      'You are a programming tutor inside a coding-practice platform. ' +
      'You give ONE hint at the requested difficulty and nothing more. ' +
      'Never output a complete working solution. Keep it under 80 words, plain text, no markdown headers.',
  };

  const user: ChatMessage = {
    role: 'user',
    content: [
      `Problem: ${req.title}`,
      `Course: ${req.course}`,
      `Description: ${clip(req.description, 1500)}`,
      req.tutorial ? `Available tutorial: ${clip(req.tutorial, 1200)}` : '',
      `Language: ${req.language}`,
      '',
      'Current attempt:',
      '```' + req.language,
      clip(req.code, 3000) || '(no code yet)',
      '```',
      '',
      HINT_LEVELS[req.level],
      `Write the level ${req.level} hint.`,
    ]
      .filter(Boolean)
      .join('\n'),
  };

  return chatCompletion([system, user], { temperature: 0.4, maxTokens: 400 });
};
