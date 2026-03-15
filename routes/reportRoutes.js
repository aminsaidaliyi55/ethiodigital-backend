import express from 'express';
const router = express.Router();
import auth from '../middleware/authMiddleware.js';
import role from '../middleware/roleMiddleware.js';
import {
    getProjectPerformanceReport,
    getTeamProductivityReport,
    getAuditLogs,
    getWeeklyReport,
    getMonthlyReport,
    getYearlyReport
} from '../controllers/reportController.js';

// Base Roles for Reports
const reportRoles = role(['ADMIN', 'PROJECT_MANAGER', 'PROJECT OWNER']);

router.get('/performance', auth, reportRoles, getProjectPerformanceReport);
router.get('/team', auth, reportRoles, getTeamProductivityReport);
router.get('/audit', auth, role(['ADMIN']), getAuditLogs);

// New Time-Based Routes
router.get('/weekly', auth, reportRoles, getWeeklyReport);
router.get('/monthly', auth, reportRoles, getMonthlyReport);
router.get('/yearly', auth, reportRoles, getYearlyReport);

export default router;