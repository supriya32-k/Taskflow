import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', analyticsController.getDashboardSummary);
router.get('/report', analyticsController.getAnalyticsReport);

export default router;
