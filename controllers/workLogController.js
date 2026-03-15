import pool from '../db.js';

/**
 * GET ALL LOGS FOR CURRENT USER
 * Includes project titles via LEFT JOIN
 */
const logActivity = async (client, userId, action, entity, entityId) => {
    await client.query(
        `INSERT INTO audit_logs (user_id, action, entity, entity_id) 
         VALUES ($1, $2, $3, $4)`,
        [userId, action, entity, entityId]
    );
};
export const getMyLogs = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                 wl.*,
                 p.title as project_name  -- Pulls from your 'title' column
             FROM work_logs wl
                      LEFT JOIN projects p ON wl.project_id = p.id
             WHERE wl.user_id = $1
             ORDER BY wl.check_in DESC`,
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        console.error("❌ SQL ERROR:", err.message);
        res.status(500).json({ error: "Database query failed" });
    }
};

/**
 * START A NEW SHIFT
 * Includes a check to prevent multiple active shifts
 */
export const clockIn = async (req, res) => {
    const { project_id, notes } = req.body;
    try {
        // 1. Check if an active shift already exists for this user
        const activeCheck = await pool.query(
            "SELECT id FROM work_logs WHERE user_id = $1 AND status = 'active'",
            [req.user.id]
        );

        if (activeCheck.rowCount > 0) {
            return res.status(400).json({ error: "You already have an active shift running." });
        }

        // 2. Insert the new active log
        const result = await pool.query(
            `INSERT INTO work_logs (user_id, project_id, notes, status) 
             VALUES ($1, $2, $3, 'active') RETURNING *`,
            [req.user.id, project_id, notes]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error("❌ Clock-in Error:", err.message);
        res.status(500).json({ error: "Failed to start shift" });
    }
};

/**
 * END AN ACTIVE SHIFT
 * Calculates hours_worked automatically using PostgreSQL intervals
 */



export const clockOut = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    try {
        const result = await pool.query(
            `UPDATE work_logs
             SET
                 check_out = CURRENT_TIMESTAMP,
                 status = 'completed',
                 -- Automated duration calculation: (seconds / 3600)
                 hours_worked = ROUND(
                         EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - check_in)) / 3600.0,
                         2
                                )
             WHERE id = $1 AND user_id = $2 AND status = 'active'
                 RETURNING *`,
            [id, userId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "No active shift found." });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("❌ Clock-out error:", err.message);
        res.status(500).json({ error: "Internal Server Error" });
    }
};