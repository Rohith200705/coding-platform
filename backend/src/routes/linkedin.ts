import { Router } from 'express';
import {
  connectLinkedIn,
  handleCallback,
  publishPost,
  sharePost,
  getLinkedInStatus,
  disconnectLinkedIn,
} from '../controllers/linkedinController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// GET /connect -> connectLinkedIn
router.get('/connect', requireAuth, connectLinkedIn);

// GET /callback -> handleCallback (no auth - LinkedIn redirects here directly)
router.get('/callback', handleCallback);

// POST /publish -> publishPost
router.post('/publish', requireAuth, publishPost);

// POST /share -> sharePost
router.post('/share', requireAuth, sharePost);

// GET /status -> getLinkedInStatus
router.get('/status', requireAuth, getLinkedInStatus);

// POST /disconnect -> disconnectLinkedIn
router.post('/disconnect', requireAuth, disconnectLinkedIn);

export default router;
