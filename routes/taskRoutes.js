import express from 'express';
const router = express.Router();

// Import middlewares
import auth from '../middleware/authMiddleware.js';
import role from '../middleware/roleMiddleware.js';

// Import controller functions
import {
    createTask,
    getAllTasks,
    getTaskById,
    updateTask,
    deleteTask
} from '../controllers/taskController.js';

/**
 * @route   POST /api/tasks
 */
router.post('/', auth, role(['PROJECT_MANAGER', 'DEVELOPER']), createTask);

/**
 * @route   GET /api/tasks
 */
router.get('/', auth, getAllTasks);

/**
 * @route   GET /api/tasks/:id
 */
router.get('/:id', auth, getTaskById);

/**
 * @route   PUT /api/tasks/:id
 */
router.put('/:id', auth, role(['PROJECT_MANAGER', 'DEVELOPER']), updateTask);

/**
 * @route   DELETE /api/tasks/:id
 */
router.delete('/:id', auth, role(['PROJECT_MANAGER', 'ADMIN']), deleteTask);

// ✅ USE THIS INSTEAD OF module.exports
export default router;