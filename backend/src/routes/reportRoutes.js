import express from 'express';
import { getAllReports, updateReportStatus } from '../controllers/videoController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('admin'));

router.get('/', getAllReports);
router.patch('/:id', updateReportStatus);

export default router;
