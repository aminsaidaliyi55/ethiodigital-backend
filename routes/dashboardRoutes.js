import express from 'express';
import { getDashboardSummary, getProjectList } from '../controllers/dashboardController.js';
import auth from '../middleware/authMiddleware.js'; // Ensure this middleware exists

const router = express.Router();

router.get('/summary', auth, getDashboardSummary);
router.get('/projects', auth, getProjectList);

export default router;