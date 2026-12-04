import { Router } from 'express';
import {
  connectGitHub,
  handleCallback,
  commitSolution,
  getGitHubStatus,
  disconnectGitHub,
} from '../controllers/githubController';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/connect', requireAuth, connectGitHub);
router.get('/callback', requireAuth, handleCallback);
router.get('/status', requireAuth, getGitHubStatus);
router.post('/commit', requireAuth, commitSolution);
router.post('/disconnect', requireAuth, disconnectGitHub);

export default router;
