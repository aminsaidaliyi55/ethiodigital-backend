// backend/routes/workLogRoutes.js
import express from 'express';
import { getMyLogs, clockIn, clockOut } from '../controllers/workLogController.js';
import auth from '../middleware/authMiddleware.js';

const router = express.Router();

// This becomes /api/work-logs/me because of the mounting in step 1
router.get('/me', auth, getMyLogs);
router.post('/clock-in', auth, clockIn);
router.put('/clock-out/:id', auth, clockOut);

export default router;