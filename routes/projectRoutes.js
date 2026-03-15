// backend/routes/projectRoutes.js
import express from 'express';
import {
    createProject,
    getAllProjects,
    updateProject,
    deleteProject
} from '../controllers/projectController.js';
import { verifyToken as auth, authorize as role } from '../middleware/authMiddleware.js';

const router = express.Router();

// Added DEPUTY_DIRECTOR to all relevant routes
router.post('/', auth, role(['PROJECT_MANAGER', 'ADMIN', 'DEPUTY_DIRECTOR']), createProject);

router.get(
    '/',
    auth,
    role(['ADMIN', 'PROJECT_MANAGER', 'PROJECT OWNER', 'DEVELOPER', 'TECHNICAL MANAGER', 'DEPUTY_DIRECTOR']),
    getAllProjects
);

router.put('/:id', auth, role(['PROJECT_MANAGER', 'ADMIN', 'DEPUTY_DIRECTOR']), updateProject);

router.delete('/:id', auth, role(['ADMIN', 'PROJECT_MANAGER', 'DEPUTY_DIRECTOR']), deleteProject);

export default router;