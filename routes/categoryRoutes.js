import express from 'express';
import { verifyToken } from '../middleware/auth.js';
import pool from '../db.js';

const router = express.Router();

// GET all categories for the dropdown
router.get('/', verifyToken, async (req, res) => {
    try {
        const { rows } = await pool.query('SELECT id, name FROM categories ORDER BY name ASC');
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

export default router;