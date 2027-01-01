import { Router } from 'express';
import { authUser } from '../middleware/auth.middleware.ts';
import { requireRole } from '../middleware/role.middleware.ts';
import { directory, personDetail, personEssays, readEssay, createEssay, updateEssay, deleteEssay, followUser, unfollowUser, feed } from '../controller/hub.controller.ts';

const router = Router();
router.use(authUser);
router.get('/directory', directory);
router.get('/feed', feed);
router.get('/people/:id', personDetail);
router.get('/people/:id/essays', personEssays);
router.get('/essays/:id', readEssay);
router.post('/essays', requireRole(['botanist', 'apprentice_botanist']), createEssay);
router.patch('/essays/:id', requireRole(['botanist', 'apprentice_botanist']), updateEssay);
router.delete('/essays/:id', requireRole(['botanist', 'apprentice_botanist', 'curator']), deleteEssay);
router.post('/follow/:id', followUser);
router.delete('/follow/:id', unfollowUser);
export default router;
