import pool from '../db.js';

/**
 * AUDIT LOG HELPER
 */
const logActivity = async (client, userId, action, entity, entityId) => {
    try {
        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity, entity_id)
             VALUES ($1, $2, $3, $4)`,
            [userId, action, entity, entityId]
        );
    } catch (err) {
        console.error("Audit Log Error:", err.message);
    }
};

/**
 * GET ALL PROJECTS
 * Logic: ADMIN and DEPUTY DIRECTOR see everything.
 * Others see only projects where they are Owner, PM, TM, or assigned to a task.
 */
export const getAllProjects = async (req, res) => {
    const userId = req.user?.id || req.user?.userId;
    const userRoles = req.user?.roles || [];

    // standardized string to "DEPUTY DIRECTOR" to match typical frontend roles
    const isHighLevelPower = userRoles.includes('ADMIN') || userRoles.includes('DEPUTY DIRECTOR');

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    try {
        let result;
        if (isHighLevelPower) {
            result = await pool.query("SELECT * FROM projects ORDER BY created_at DESC");
        } else {
            result = await pool.query(
                `SELECT DISTINCT p.* FROM projects p
                                              LEFT JOIN activities a ON p.id = a.project_id
                                              LEFT JOIN tasks t ON a.id = t.activity_id
                 WHERE p.owner_id = $1
                    OR p.manager_id = $1
                    OR p.technical_manager_id = $1
                    OR t.assigned_to = $1
                 ORDER BY p.created_at DESC`,
                [userId]
            );
        }
        res.status(200).json(result.rows);
    } catch (err) {
        console.error("Fetch Projects Error:", err.message);
        res.status(500).json({ message: "Server error" });
    }
};

/**
 * CREATE PROJECT
 */
export const createProject = async (req, res) => {
    const userId = req.user?.id || req.user?.userId;
    const userRoles = req.user?.roles || [];

    const allowedRoles = ['ADMIN', 'PROJECT_MANAGER', 'DEPUTY DIRECTOR'];
    const canCreate = userRoles.some(role => allowedRoles.includes(role));

    if (!canCreate) {
        return res.status(403).json({ message: "Forbidden: Only Admin, PM, or Deputy Director can register projects." });
    }

    const {
        title, description, start_date, end_date, budget,
        owner_id, manager_id, technical_manager_id, status
    } = req.body;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const result = await client.query(
            `INSERT INTO projects (
                title, description, start_date, end_date, budget, 
                owner_id, manager_id, technical_manager_id, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
            [title, description, start_date, end_date, budget, owner_id, manager_id, technical_manager_id, status || 'active']
        );

        const newProject = result.rows[0];
        await logActivity(client, userId, 'CREATE', 'PROJECT', newProject.id);

        await client.query('COMMIT');
        res.status(201).json(newProject);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Create Project Error:", err.message);
        res.status(500).json({ message: "Project creation failed" });
    } finally {
        client.release();
    }
};

/**
 * UPDATE PROJECT
 */
export const updateProject = async (req, res) => {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId;
    const userRoles = req.user?.roles || [];

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const check = await client.query("SELECT * FROM projects WHERE id = $1", [id]);
        if (check.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: "Project not found" });
        }

        const project = check.rows[0];

        // Permission Logic: Admin/Deputy Director can edit anything. PM can edit projects they manage.
        const isAuthorized = userRoles.includes('ADMIN') ||
            userRoles.includes('DEPUTY DIRECTOR') ||
            (userRoles.includes('PROJECT_MANAGER') && String(project.manager_id) === String(userId));

        if (!isAuthorized) {
            await client.query('ROLLBACK');
            return res.status(403).json({ message: "Forbidden: Write access restricted." });
        }

        const { title, description, status, start_date, end_date, budget, owner_id, manager_id, technical_manager_id } = req.body;

        const result = await client.query(
            `UPDATE projects SET 
                title=$1, description=$2, status=$3, start_date=$4, 
                end_date=$5, budget=$6, owner_id=$7, manager_id=$8, 
                technical_manager_id=$9, updated_at=CURRENT_TIMESTAMP 
             WHERE id=$10 RETURNING *`,
            [title, description, status, start_date, end_date, budget, owner_id, manager_id, technical_manager_id, id]
        );

        await logActivity(client, userId, 'UPDATE', 'PROJECT', id);
        await client.query('COMMIT');
        res.status(200).json(result.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Update Project Error:", err.message);
        res.status(500).json({ message: "Update failed" });
    } finally {
        client.release();
    }
};

/**
 * DELETE PROJECT
 */
export const deleteProject = async (req, res) => {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId;
    const userRoles = req.user?.roles || [];

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const check = await client.query("SELECT * FROM projects WHERE id = $1", [id]);
        if (check.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: "Project not found" });
        }

        const project = check.rows[0];

        // Permission Logic: Admin/Deputy Director can delete anything. PM can delete projects they manage.
        const isAuthorized = userRoles.includes('ADMIN') ||
            userRoles.includes('DEPUTY DIRECTOR') ||
            (userRoles.includes('PROJECT_MANAGER') && String(project.manager_id) === String(userId));

        if (!isAuthorized) {
            await client.query('ROLLBACK');
            return res.status(403).json({ message: "Forbidden: Deletion restricted." });
        }

        await client.query("DELETE FROM projects WHERE id = $1", [id]);
        await logActivity(client, userId, 'DELETE', 'PROJECT', id);

        await client.query('COMMIT');
        res.status(200).json({ message: "Project deleted successfully" });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Delete Project Error:", err.message);
        res.status(500).json({ error: "Delete failed" });
    } finally {
        client.release();
    }
};