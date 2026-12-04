import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import { register, login, getMe } from '../controllers/authController';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(60),
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30)
    .regex(/^[a-zA-Z0-9_.]+$/, 'Username can only contain letters, numbers, _ and .'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
});

// POST /api/auth/register -> register
router.post('/register', validate(registerSchema), register);

// POST /api/auth/login -> login
router.post('/login', validate(loginSchema), login);

// GET /api/auth/me -> getMe (protected)
router.get('/me', requireAuth, getMe);

export default router;
