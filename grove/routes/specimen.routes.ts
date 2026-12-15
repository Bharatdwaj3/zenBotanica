import { getBotanyFacts } from '../controller/botany.controller.ts';
import { Router } from 'express';
import { authUser } from '../middleware/auth.middleware.ts';
import checkPermission from '../middleware/permission.middleware.ts';
import { requireInternalSecret } from '../middleware/internal.middleware.ts';
import { listSpecimens, getSpecimen, registerSpecimen, updateSpecimen, removeSpecimen, adjustStock, getNewArrivals, getSimilarSpecimens, getTrending, getFeatured, bulkSetFeatured, bulkSetWeeklyBloom } from '../controller/specimen.controller.ts';

const router = Router();

router.get('/', listSpecimens);
router.get('/new-arrivals', getNewArrivals);
router.get('/trending', getTrending);
router.get('/featured', getFeatured);
router.get('/:id', getSpecimen);
router.get('/:id/similar', getSimilarSpecimens);
router.get("/:id/botany", getBotanyFacts);

router.post('/', authUser, checkPermission('addSpecimen'), registerSpecimen);
router.put('/:id', authUser, checkPermission('editSpecimen'), updateSpecimen);
router.delete('/:id', authUser, checkPermission('delSpecimen'), removeSpecimen);
router.patch('/:id/stock', requireInternalSecret, adjustStock);
router.patch('/bulk-featured', authUser, checkPermission('editSpecimen'), bulkSetFeatured);
router.patch('/bulk-weekly-bloom', authUser, checkPermission('editSpecimen'), bulkSetWeeklyBloom);

export default router;