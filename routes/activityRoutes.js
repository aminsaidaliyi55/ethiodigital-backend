import express from 'express';
const router = express.Router();
import {
    getProjectActivities,
    createProjectActivity,
    updateActivity,
    createActivityTask,
    updateActivityTask,
    deleteActivity,
    deleteActivityTask
} from '../controllers/activityController.js';

import { verifyToken } from '../middleware/auth.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

// Apply authentication middleware to all activity routes
router.use(verifyToken);

// --- ACTIVITY (MILESTONE) ROUTES ---

/**
 * GET: Fetch all activities/milestones for a specific project
 * Roles: Owners, Managers, and Developers/Technical Managers can view
 */
router.get('/project/:projectId',
    roleMiddleware(['PROJECT OWNER', 'DEVELOPER', 'CLIENT', 'ADMIN', 'PROJECT_MANAGER', 'TECHNICAL MANAGER', "DEPUTY DIRECTOR"]),
    getProjectActivities
);

/**
 * POST: Create a new project activity
 * Roles: Restricted to Project Managers and Admins
 */
router.post('/project/:projectId',
    roleMiddleware(['PROJECT_MANAGER', 'ADMIN']),
    createProjectActivity
);

/**
 * PUT: Update activity details (Description/Dates)
 * Roles: Restricted to Project Managers and Admins
 */
router.put('/:id',
    roleMiddleware(['PROJECT_MANAGER', 'ADMIN']),
    updateActivity
);

/**
 * DELETE: Delete an entire activity and its nested tasks
 * Roles: Restricted to Project Managers and Admins
 */
router.delete('/:id',
    roleMiddleware(['PROJECT_MANAGER', 'ADMIN']),
    deleteActivity
);

// --- TASK ROUTES ---

/**
 * POST: Create a task within an activity
 * Roles: Project Managers and Technical Managers/Developers
 */
router.post('/:activityId/tasks',
    roleMiddleware(['PROJECT_MANAGER', 'TECHNICAL MANAGER', 'DEVELOPER', 'ADMIN']),
    createActivityTask
);

/**
 * PUT: Update task progress, weight, or assignee
 * Roles: Project Managers and Technical Managers/Developers
 */
router.put('/tasks/:id',
    roleMiddleware(['PROJECT_MANAGER', 'TECHNICAL MANAGER', 'DEVELOPER', 'ADMIN']),
    updateActivityTask
);

/**
 * DELETE: Delete a specific task
 * Roles: Project Managers and Technical Managers/Developers
 */
router.delete('/tasks/:id',
    roleMiddleware(['PROJECT_MANAGER', 'TECHNICAL MANAGER', 'DEVELOPER', 'ADMIN']),
    deleteActivityTask
);

export default router;