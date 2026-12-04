import { Router } from 'express';
import { runCode, visualizeCode, runCodeConsole } from '../controllers/codeController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// POST /run -> runCode
router.post('/run', requireAuth, runCode);

// POST /console -> runCodeConsole (raw stdin/stdout, no test-case comparison)
router.post('/console', requireAuth, runCodeConsole);

// POST /visualize -> visualizeCode
router.post('/visualize', requireAuth, visualizeCode);

export default router;
