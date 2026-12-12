import { Router } from 'express';
import { body } from 'express-validator';
import * as teamController from '../controllers/teamController.js';
import { requireAuth } from '../middleware/auth.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

router.get('/', teamController.listTeamMembers);

router.post(
  '/',
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('role').optional().trim().isLength({ max: 100 }),
  ],
  handleValidation,
  teamController.createTeamMember
);

router.get('/:id', teamController.getTeamMemberDetails);

router.put(
  '/:id',
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('email').optional().isEmail().normalizeEmail(),
    body('role').optional().trim().isLength({ max: 100 }),
  ],
  handleValidation,
  teamController.updateTeamMember
);

router.delete('/:id', teamController.deleteTeamMember);

export default router;
