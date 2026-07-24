import { Router } from 'express';
import {
  crearReserva,
  getReserva,
  cancelarReserva,
  reprogramarReserva,
} from '../../controllers/public/reservaPublicaController';
import { checkPageStatusActiva } from '../../middlewares/checkPageStatus';
import { checkPlanLimitsOnReserva } from '../../middlewares/planLimits';
import { optionalAuthenticateClient } from '../../middlewares/clientAuth';

const router = Router();

router.post('/', checkPageStatusActiva, optionalAuthenticateClient, checkPlanLimitsOnReserva, crearReserva);
router.get('/:token', getReserva);
router.post('/:token/cancelar', checkPageStatusActiva, cancelarReserva);
router.post('/:token/reprogramar', checkPageStatusActiva, reprogramarReserva);

export default router;
