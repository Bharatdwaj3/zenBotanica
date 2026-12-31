import { getBotanyFacts } from '../controller/botany.controller.ts';
import { getKit, getKitQueue, suggestKit, withdrawKit, decideKit } from '../controller/kit.controller.ts';
import { canTendSpecimen, caretakerUpdate } from '../controller/caretaker.controller.ts';
import { getSpecimenContext, getReference } from '../controller/reference.controller.ts';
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
router.get('/reference', getReference);
router.get('/:id', getSpecimen);
router.get('/:id/similar', getSimilarSpecimens);
router.get("/:id/botany", getBotanyFacts);
router.get("/:id/context", getSpecimenContext);
router.get('/:id/kit', getKit);
router.get('/:id/kit/queue', authUser, getKitQueue);
router.post('/:id/kit', authUser, checkPermission('suggestKit'), suggestKit);
router.delete('/:id/kit/:kitId', authUser, checkPermission('suggestKit'), withdrawKit);
router.patch('/:id/kit/:kitId', authUser, checkPermission('decideKit'), decideKit);

router.post('/', authUser, checkPermission('addSpecimen'), registerSpecimen);
router.put('/:id', authUser, checkPermission('editSpecimen'), updateSpecimen);
router.delete('/:id', authUser, checkPermission('delSpecimen'), removeSpecimen);
router.patch('/:id/stock', requireInternalSecret, adjustStock);
router.get('/:id/can-tend', authUser, canTendSpecimen);
router.patch('/:id/caretaker', authUser, checkPermission('tendSpecimen'), caretakerUpdate);
router.patch('/bulk-featured', authUser, checkPermission('editSpecimen'), bulkSetFeatured);
router.patch('/bulk-weekly-bloom', authUser, checkPermission('editSpecimen'), bulkSetWeeklyBloom);

export default router;