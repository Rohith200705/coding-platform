import { Router } from 'express';
import { submitSolution } from '../controllers/submissionController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// POST /submit -> submitSolution
router.post('/submit', requireAuth, submitSolution);

export default router;
