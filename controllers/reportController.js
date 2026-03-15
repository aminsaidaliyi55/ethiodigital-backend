import pool from '../db.js';

// HELPER: Insert audit logs
const logActivity = async (userId, action, entity, entityId) => {
    try {
        await pool.query(
            `INSERT INTO audit_logs (user_id, action, entity, entity_id)
             VALUES ($1, $2, $3, $4)`,
            [userId, action, entity, entityId || 0]
        );
    } catch (err) {
        console.error("Audit Logging Error:", err.message);
    }
};

/**
 * DASHBOARD OVERVIEW
 */
export const getDashboardStats = async (req, res) => {
    try {
        const stats = await pool.query(`
            SELECT
                    (SELECT COUNT(*) FROM projects) as projects_count,
                    (SELECT COUNT(*) FROM tasks WHERE status != 'completed') as tasks_count,
                (SELECT COUNT(*) FROM users) as users_count,
                (SELECT COUNT(*) FROM tasks WHERE deadline > NOW() AND deadline < NOW() + INTERVAL '48 hours') as deadlines_count
        `);

        // Combining work logs and audit logs for a richer "Recent Activity" view
        const activities = await pool.query(`
            SELECT al.action as activity, u.name as operator, al.created_at as timestamp, al.entity as status
            FROM audit_logs al
                JOIN users u ON al.user_id = u.id
            ORDER BY al.created_at DESC
                LIMIT 5
        `);

        res.json({ stats: stats.rows[0], activities: activities.rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/**
 * TIME-BASED REPORTS
 */

export const getWeeklyReport = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                TO_CHAR(check_in, 'Day') as day_name,
                COUNT(*) as activity_count
            FROM work_logs
            WHERE check_in >= NOW() - INTERVAL '7 days'
            GROUP BY day_name, EXTRACT(DOW FROM check_in)
            ORDER BY EXTRACT(DOW FROM check_in)
        `);
        res.status(200).json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Weekly Report Error", error: err.message });
    }
};

export const getMonthlyReport = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                p.id, p.title, p.status,
                u_owner.name as owner_name,
                u_manager.name as manager_name,
                COALESCE(pb.total_budget, 0) as total_budget,
                COALESCE((SELECT SUM(amount) FROM expenses WHERE project_id = p.id), 0) as total_spent,
                COALESCE((
                             SELECT COUNT(t.id)
                             FROM tasks t
                             WHERE t.activity_id IN (SELECT id FROM activities WHERE project_id = p.id)
                               AND t.status = 'completed'
                         ), 0) as tasks_done
            FROM projects p
                     LEFT JOIN users u_owner ON p.owner_id = u_owner.id
                     LEFT JOIN users u_manager ON p.manager_id = u_manager.id
                     LEFT JOIN project_budgets pb ON p.id = pb.project_id
            ORDER BY p.created_at DESC
        `);
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ error: "Failed to generate monthly analytics." });
    }
};

export const getYearlyReport = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                TO_CHAR(created_at, 'Month') as month,
                COUNT(id) as projects_launched
            FROM projects
            WHERE created_at >= NOW() - INTERVAL '1 year'
            GROUP BY month, EXTRACT(MONTH FROM created_at)
            ORDER BY EXTRACT(MONTH FROM created_at)
        `);
        res.status(200).json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Yearly Report Error", error: err.message });
    }
};

/**
 * PERFORMANCE & AUDIT
 */
export const getProjectPerformanceReport = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.id, p.title, p.status, p.budget as total_budget,
                   COALESCE(AVG(t.progress), 0) as average_readiness,
                   COUNT(DISTINCT a.id) as activity_count
            FROM projects p
                     LEFT JOIN activities a ON p.id = a.project_id
                     LEFT JOIN tasks t ON a.id = t.activity_id
            GROUP BY p.id ORDER BY average_readiness DESC
        `);
        res.status(200).json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Performance Error", error: err.message });
    }
};

export const getTeamProductivityReport = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                u.id, u.name,
                COUNT(t.id) as total_tasks,
                COALESCE(AVG(t.progress), 0) as avg_progress
            FROM users u
                     LEFT JOIN tasks t ON u.id = t.assigned_to
            GROUP BY u.id, u.name
            ORDER BY avg_progress DESC
        `);
        res.status(200).json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Team Report Error", error: err.message });
    }
};

export const getAuditLogs = async (req, res) => {
    const adminId = req.user?.id || req.user?.userId;
    try {
        const result = await pool.query(`
            SELECT
                al.id, al.action as status, al.entity as title, al.entity_id,
                al.created_at as updated_at, u.name as agent_name
            FROM audit_logs al
                     LEFT JOIN users u ON al.user_id = u.id
            ORDER BY al.created_at DESC
                LIMIT 100
        `);

        // --- AUDIT LOG ---
        // Log that an admin viewed the security logs
        if (adminId) {
            await logActivity(adminId, 'ACCESS', 'System Audit Logs', adminId);
        }

        res.status(200).json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Audit Log Error", error: err.message });
    }
};