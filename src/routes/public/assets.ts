import { Router } from 'express';
import { getAsset, getEntityAsset } from '../../controllers/public/assetsController';

const router = Router();

router.get('/:entity(servicio|producto|profesional)/:id', getEntityAsset);
router.get('/:type(logo|hero|favicon)', getAsset);

export default router;
