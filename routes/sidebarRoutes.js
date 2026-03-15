import express from 'express';
const router = express.Router();
import pool from '../db.js';
import auth from '../middleware/authMiddleware.js';

// Matches GET /api/sidebar/stats
router.get('/stats', auth, async (req, res) => {
    try {
        // Example query to get counts for the sidebar
        const projectCount = await pool.query('SELECT COUNT(*) FROM projects');
        const taskCount = await pool.query('SELECT COUNT(*) FROM tasks');

        res.json({
            projects: parseInt(projectCount.rows[0].count),
            tasks: parseInt(taskCount.rows[0].count)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;