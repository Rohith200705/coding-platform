import { Router } from 'express';
import { getAchievements } from '../controllers/achievementController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// GET / -> getAchievements
router.get('/', requireAuth, getAchievements);

export default router;
