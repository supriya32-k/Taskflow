import { Router } from 'express';
import * as activityController from '../controllers/activityController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', activityController.listActivities);

export default router;
