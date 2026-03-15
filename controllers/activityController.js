import pool from '../db.js';

/**
 * Helper function to insert audit logs.
 * Uses the existing client to ensure it participates in the current transaction.
 */
const logActivity = async (client, userId, action, entity, entityId) => {
    if (!userId) return;
    await client.query(
        `INSERT INTO audit_logs (user_id, action, entity, entity_id)
         VALUES ($1, $2, $3, $4)`,
        [userId, action, entity, entityId]
    );
};

// GET: Fetch activities with nested tasks
export const getProjectActivities = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ error: "Access denied. User not authenticated." });
    }

    const { projectId } = req.params;
    const userId = req.user.id || req.user.userId;
    const userRole = req.user.role || (req.user.roles && req.user.roles[0]);

    if (!projectId || isNaN(projectId)) {
        return res.status(400).json({ error: "A valid numeric Project ID is required." });
    }

    try {
        // Updated: Added DEPUTY DIRECTOR to high-level oversight
        const isAdminOrManager = ['ADMIN', 'DEPUTY DIRECTOR', 'PROJECT_MANAGER', 'TECHNICAL MANAGER', 'PROJECT OWNER'].includes(userRole);

        const query = `
            SELECT a.*,
                   COALESCE(
                           (SELECT json_agg(t.* ORDER BY t.id ASC)
                            FROM tasks t
                            WHERE t.activity_id = a.id
                              AND (t.assigned_to = $2 OR $3 = TRUE)
                           ), '[]'
                   ) as tasks
            FROM activities a
            WHERE a.project_id = $1
              AND (a.user_id = $2 OR $3 = TRUE OR EXISTS (
                SELECT 1 FROM tasks t WHERE t.activity_id = a.id AND t.assigned_to = $2
            ))
            ORDER BY a.id ASC`;

        const result = await pool.query(query, [projectId, userId, isAdminOrManager]);
        res.json({ activities: result.rows });
    } catch (err) {
        console.error("GET Activities Error:", err);
        res.status(500).json({ error: "Database retrieval failed." });
    }
};

// POST: Create Activity (Milestone)
export const createProjectActivity = async (req, res) => {
    const { projectId } = req.params;
    const { description, weight, user_id, start_date, end_date } = req.body;
    const currentUserId = req.user?.id;
    const userRole = req.user.role || (req.user.roles && req.user.roles[0]);

    // Role Guard: DEPUTY DIRECTOR added
    const isAuthorized = ['ADMIN', 'DEPUTY DIRECTOR', 'PROJECT_MANAGER'].includes(userRole);
    if (!isAuthorized) {
        return res.status(403).json({ error: "Forbidden: Insufficient permissions to create milestones." });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await client.query(
            `INSERT INTO activities (project_id, description, weight, user_id, start_date, end_date)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [projectId, description, weight || 0, user_id, start_date || null, end_date || null]
        );

        const newActivity = result.rows[0];
        await logActivity(client, currentUserId, 'CREATE', 'Project Activity', newActivity.id);

        await client.query('COMMIT');
        res.status(201).json(newActivity);
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
};

// PUT: Update Activity
export const updateActivity = async (req, res) => {
    const { id } = req.params;
    const { description, weight, start_date, end_date } = req.body;
    const currentUserId = req.user?.id;
    const userRole = req.user.role || (req.user.roles && req.user.roles[0]);

    const isAuthorized = ['ADMIN', 'DEPUTY DIRECTOR', 'PROJECT_MANAGER'].includes(userRole);
    if (!isAuthorized) {
        return res.status(403).json({ error: "Forbidden: Access denied." });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await client.query(
            `UPDATE activities SET description = $1, weight = $2, start_date = $3, end_date = $4 WHERE id = $5 RETURNING *`,
            [description, weight, start_date || null, end_date || null, id]
        );

        if (result.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: "Activity not found." });
        }

        await logActivity(client, currentUserId, 'UPDATE', 'Project Activity', id);
        await client.query('COMMIT');
        res.json(result.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
};

/**
 * POST: Create Task
 * Fixes "SyntaxError: does not provide an export named 'createActivityTask'"
 */
export const createActivityTask = async (req, res) => {
    const { activityId } = req.params;
    const { title, weight, project_id, progress, start_date, end_date, assigned_to } = req.body;
    const currentUserId = req.user?.id;
    const userRole = req.user.role || (req.user.roles && req.user.roles[0]);

    const isAuthorized = ['ADMIN', 'DEPUTY DIRECTOR', 'TECHNICAL MANAGER', 'PMO'].includes(userRole);
    if (!isAuthorized) {
        return res.status(403).json({ error: "Forbidden: Task management restricted." });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const finalProjectId = project_id && project_id !== 'undefined' ? project_id : null;
        const status = (Number(progress) >= 100 ? 'completed' : 'pending');

        const result = await client.query(
            `INSERT INTO tasks (activity_id, project_id, title, weight, progress, start_date, end_date, assigned_to, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
            [activityId, finalProjectId, title, weight || 0, progress || 0, start_date || null, end_date || null, assigned_to || null, status]
        );

        const newTask = result.rows[0];
        await logActivity(client, currentUserId, 'CREATE', 'Project Task', newTask.id);

        await client.query('COMMIT');
        res.status(201).json(newTask);
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
};

// PUT: Update Task
export const updateActivityTask = async (req, res) => {
    const { id } = req.params;
    const { title, weight, progress, start_date, end_date, assigned_to, project_id } = req.body;
    const currentUserId = req.user?.id;
    const userRole = req.user.role || (req.user.roles && req.user.roles[0]);

    const isAuthorized = ['ADMIN', 'DEPUTY DIRECTOR', 'TECHNICAL MANAGER', 'PMO'].includes(userRole);
    if (!isAuthorized) return res.status(403).json({ error: "Forbidden." });

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const status = (Number(progress) >= 100 ? 'completed' : 'pending');

        const taskResult = await client.query(
            `UPDATE tasks SET title = $1, weight = $2, progress = $3, start_date = $4, end_date = $5, assigned_to = $6,
                              status = $7 WHERE id = $8 RETURNING *`,
            [title, weight, progress, start_date || null, end_date || null, assigned_to || null, status, id]
        );

        if (taskResult.rowCount === 0) throw new Error("Task not found");

        if (project_id && project_id !== 'undefined') {
            const progressRes = await client.query(
                `SELECT COALESCE(SUM((progress * weight) / 100.0), 0) as total FROM tasks WHERE project_id = $1`,
                [project_id]
            );
            const total = Math.round(parseFloat(progressRes.rows[0].total));
            await client.query(`UPDATE projects SET status = $1 WHERE id = $2`, [total >= 100 ? 'completed' : 'active', project_id]);
        }

        await logActivity(client, currentUserId, 'UPDATE', 'Project Task', id);
        await client.query('COMMIT');
        res.json(taskResult.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
};

// DELETE: Delete Activity (Milestone)
export const deleteActivity = async (req, res) => {
    const { id } = req.params;
    const currentUserId = req.user?.id;
    const userRole = req.user.role || (req.user.roles && req.user.roles[0]);

    if (!['ADMIN', 'DEPUTY DIRECTOR'].includes(userRole)) {
        return res.status(403).json({ error: "Forbidden: Only Admin or Deputy Director can delete milestones." });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query("DELETE FROM tasks WHERE activity_id = $1", [id]);
        const result = await client.query("DELETE FROM activities WHERE id = $1 RETURNING *", [id]);

        if (result.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: "Activity not found" });
        }

        await logActivity(client, currentUserId, 'DELETE', 'Project Activity', id);
        await client.query('COMMIT');
        res.status(200).json({ message: "Activity deleted successfully." });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: "Deletion failed." });
    } finally {
        client.release();
    }
};

// DELETE: Delete a specific task
export const deleteActivityTask = async (req, res) => {
    const { id } = req.params;
    const currentUserId = req.user?.id;
    const userRole = req.user.role || (req.user.roles && req.user.roles[0]);

    const isAuthorized = ['ADMIN', 'DEPUTY DIRECTOR', 'TECHNICAL MANAGER', 'PMO'].includes(userRole);
    if (!isAuthorized) return res.status(403).json({ error: "Forbidden." });

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await client.query("DELETE FROM tasks WHERE id = $1 RETURNING *", [id]);

        if (result.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: "Task not found." });
        }

        await logActivity(client, currentUserId, 'DELETE', 'Project Task', id);
        await client.query('COMMIT');
        res.json({ message: "Task deleted successfully." });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: "Database error during task deletion." });
    } finally {
        client.release();
    }
};