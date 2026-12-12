import { Router } from 'express';
import { body } from 'express-validator';
import * as projectController from '../controllers/projectController.js';
import { requireAuth } from '../middleware/auth.js';
import { handleValidation } from '../middleware/validate.js';
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../models/Project.js';

const router = Router();
router.use(requireAuth);

router.get('/', projectController.listProjects);

router.post(
  '/',
  [
    body('name').trim().isLength({ min: 2, max: 140 }).withMessage('Project name must be 2-140 characters.'),
    body('description').optional().isString().isLength({ max: 2000 }),
    body('priority').optional().isIn(PROJECT_PRIORITIES),
    body('status').optional().isIn(PROJECT_STATUSES),
  ],
  handleValidation,
  projectController.createProject
);

router.get('/:id', projectController.getProjectDetails);

router.put(
  '/:id',
  [
    body('name').optional().trim().isLength({ min: 2, max: 140 }),
    body('description').optional().isString().isLength({ max: 2000 }),
    body('priority').optional().isIn(PROJECT_PRIORITIES),
    body('status').optional().isIn(PROJECT_STATUSES),
    body('progress').optional().isFloat({ min: 0, max: 100 }),
  ],
  handleValidation,
  projectController.updateProject
);

router.delete('/:id', projectController.deleteProject);

export default router;
