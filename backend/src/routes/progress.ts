import { Router } from 'express';
import { getProgress, getEnrolled, enrollCourse } from '../controllers/progressController';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, getProgress);
router.get('/enrolled', requireAuth, getEnrolled);
router.post('/enroll', requireAuth, enrollCourse);

export default router;
