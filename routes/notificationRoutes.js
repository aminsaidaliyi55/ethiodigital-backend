import express from 'express';
import pool from '../db.js';
import { verifyToken } from '../middleware/auth.js';

const router = express.Router();

// GET all notifications for the logged-in user
router.get('/', verifyToken, async (req, res) => {
    try {
        // Use the mapped ID from your middleware
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT * FROM notifications 
             WHERE user_id = $1 
             ORDER BY created_at DESC 
             LIMIT 20`,
            [userId]
        );

        res.json(result.rows);
    } catch (err) {
        console.error("Fetch Error:", err);
        res.status(500).json({ error: "Failed to load notifications" });
    }
});

// PUT: Mark all as read
router.put('/read-all', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;

        await pool.query(
            'UPDATE notifications SET read = TRUE WHERE user_id = $1 AND read = FALSE',
            [userId]
        );

        res.json({ message: "Notifications marked as read" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

export default router;