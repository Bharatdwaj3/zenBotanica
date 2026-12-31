import { Router } from 'express';
import { requireInternalSecret } from '../middleware/internal.middleware.ts';
import { getSessionCounts, internalTend, caretakerAssigned, notifyRelay } from '../controller/internal.controller.ts';

const router = Router();

router.get('/session-counts', requireInternalSecret, getSessionCounts);
router.get('/caretaker-assigned', requireInternalSecret, caretakerAssigned);
router.post('/tend', requireInternalSecret, internalTend);
router.post('/notify', requireInternalSecret, notifyRelay);

export default router;
