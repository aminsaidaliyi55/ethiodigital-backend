import pool from '../db.js';

// HELPER: Insert audit logs
const logActivity = async (client, userId, action, entity, entityId) => {
    try {
        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity, entity_id) 
             VALUES ($1, $2, $3, $4)`,
            [userId, action, entity, entityId || 0]
        );
    } catch (err) {
        console.error("Audit Logging Error:", err.message);
    }
};

/**
 * READ OPERATIONS
 */

// Get all tasks
export const getAllTasks = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM tasks ORDER BY created_at DESC');
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get a single task by ID
export const getTaskById = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Task not found" });
        }
        res.status(200).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

/**
 * MUTATION OPERATIONS (With Audit Logs)
 */

// Create a new task
export const createTask = async (req, res) => {
    const { title, description, status, due_date, assigned_user_id, activity_id } = req.body;
    const adminId = req.user?.id || req.user?.userId;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query(
            `INSERT INTO tasks (title, description, status, due_date, assigned_user_id, activity_id) 
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [title, description, status || 'pending', due_date, assigned_user_id, activity_id]
        );

        const newTask = result.rows[0];

        // --- AUDIT LOG ---
        if (adminId) {
            await logActivity(client, adminId, 'CREATE', 'Task', newTask.id);
        }

        await client.query('COMMIT');
        res.status(201).json(newTask);
    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
};

// Update a task
export const updateTask = async (req, res) => {
    const { id } = req.params;
    const { title, description, status, due_date, assigned_user_id } = req.body;
    const adminId = req.user?.id || req.user?.userId;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query(
            `UPDATE tasks
             SET title = $1, description = $2, status = $3, due_date = $4, assigned_user_id = $5, updated_at = NOW()
             WHERE id = $6 RETURNING *`,
            [title, description, status, due_date, assigned_user_id, id]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: "Task not found" });
        }

        // --- AUDIT LOG ---
        if (adminId) {
            await logActivity(client, adminId, 'UPDATE', 'Task', id);
        }

        await client.query('COMMIT');
        res.status(200).json(result.rows[0]);
    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
};

// Delete a task
export const deleteTask = async (req, res) => {
    const { id } = req.params;
    const adminId = req.user?.id || req.user?.userId;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query('DELETE FROM tasks WHERE id = $1 RETURNING *', [id]);

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: "Task not found" });
        }

        // --- AUDIT LOG ---
        // Log before record is gone or use the returned ID
        if (adminId) {
            await logActivity(client, adminId, 'DELETE', 'Task', id);
        }

        await client.query('COMMIT');
        res.status(200).json({ message: "Task deleted successfully" });
    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
};