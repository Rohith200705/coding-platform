import { Router } from 'express';
import { getProfile, updateProfile } from '../controllers/userController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// GET /profile -> getProfile
router.get('/profile', requireAuth, getProfile);

// PATCH /profile -> updateProfile
router.patch('/profile', requireAuth, updateProfile);

export default router;
