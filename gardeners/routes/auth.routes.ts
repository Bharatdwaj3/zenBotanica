import { Router } from 'express';
import { authUser } from '../middleware/auth.middleware.ts';
import { requireRole } from '../middleware/role.middleware.ts';
import { refreshAccessToken } from '../middleware/token.middleware.ts';
import { register, login, logout, getProfile, updateUserRole, deleteUser, completeProfile, updateMyProfile } from '../controller/auth.controller.ts';

import { approveMerchant } from '../controller/merchant.controller.ts';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', authUser, logout);
router.post('/refresh', refreshAccessToken);

router.get('/profile', authUser, getProfile);
router.patch('/profile', authUser, updateMyProfile);
router.post('/profile', authUser, completeProfile);
router.put('/role', authUser, requireRole(['curator']), updateUserRole);
router.patch('/merchant/:id/approve', authUser, requireRole(['curator']), approveMerchant);
router.delete('/user/:id', authUser, requireRole(['curator']), deleteUser);

export default router;