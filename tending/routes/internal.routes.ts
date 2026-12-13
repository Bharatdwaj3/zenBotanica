import { Router } from 'express';
import { requireInternalSecret } from '../middleware/internal.middleware.ts';
import { getSessionCounts, internalTend } from '../controller/internal.controller.ts';

const router = Router();

router.get('/session-counts', requireInternalSecret, getSessionCounts);
router.post('/tend', requireInternalSecret, internalTend);

export default router;
