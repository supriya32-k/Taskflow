import { Router } from 'express';
import { body } from 'express-validator';
import * as taskController from '../controllers/taskController.js';
import { requireAuth } from '../middleware/auth.js';
import { handleValidation } from '../middleware/validate.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';

const router = Router();
router.use(requireAuth);

router.get('/overdue', taskController.getOverdueTasks);
router.get('/', taskController.listTasks);

router.post(
  '/',
  [
    body('projectId').notEmpty().withMessage('projectId is required.'),
    body('title').trim().isLength({ min: 2, max: 200 }).withMessage('Task title must be 2-200 characters.'),
    body('description').optional().isString().isLength({ max: 2000 }),
    body('priority').optional().isIn(TASK_PRIORITIES),
    body('status').optional().isIn(TASK_STATUSES),
  ],
  handleValidation,
  taskController.createTask
);

router.get('/:id', taskController.getTaskById);

router.put(
  '/:id',
  [
    body('title').optional().trim().isLength({ min: 2, max: 200 }),
    body('description').optional().isString().isLength({ max: 2000 }),
    body('priority').optional().isIn(TASK_PRIORITIES),
    body('status').optional().isIn(TASK_STATUSES),
  ],
  handleValidation,
  taskController.updateTask
);

router.patch(
  '/:id/status',
  [body('status').isIn(TASK_STATUSES).withMessage(`Status must be one of: ${TASK_STATUSES.join(', ')}`)],
  handleValidation,
  taskController.updateTaskStatus
);

router.patch('/:id/assign', taskController.assignTask);
router.delete('/:id', taskController.deleteTask);

export default router;
