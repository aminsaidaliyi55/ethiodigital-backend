// dashboardController.js
import pool from '../db.js';

export const getDashboardSummary = async (req, res) => {
    const userId = req.user?.id || req.user?.userId;
    const role = (req.user?.role || 'USER').toUpperCase();

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    try {
        const isAdmin = role === 'ADMIN';

        // Define Visibility: Admin sees all. Others see where they are Owner, PM, Tech Manager,
        // OR where they are a Developer assigned to a specific task within that project.
        const projectFilter = isAdmin ? "1=1" :
            `(p.owner_id = $1 OR p.manager_id = $1 OR p.technical_manager_id = $1 OR p.id IN (
                SELECT a.project_id FROM activities a 
                JOIN tasks t ON a.id = t.activity_id 
                WHERE t.assigned_to = $1
            ))`;

        const queryParams = isAdmin ? [] : [userId];

        const query = `
            SELECT
                (SELECT COUNT(*)::int FROM projects p WHERE ${projectFilter}) as "projectsCount",
                (SELECT COUNT(*)::int FROM projects p WHERE (${projectFilter}) AND (p.status ILIKE '%active%' OR p.status ILIKE '%In Progress%')) as "activeCount",
                (SELECT COUNT(*)::int FROM projects p WHERE (${projectFilter}) AND p.status ILIKE '%completed%') as "completedCount",
                (SELECT COUNT(*)::int FROM projects p WHERE (${projectFilter}) AND p.status ILIKE '%overdue%') as "overdueCount",
                (SELECT COUNT(*)::int FROM users) as "usersCount",
                COALESCE((SELECT SUM(pb.total_budget) FROM project_budgets pb JOIN projects p ON pb.project_id = p.id WHERE ${projectFilter}), 0)::float as "totalBudget",
                COALESCE((SELECT SUM(i.amount) FROM invoices i JOIN projects p ON i.project_id = p.id WHERE i.status ILIKE '%Paid%' AND (${projectFilter})), 0)::float as "totalPaid"
        `;

        const result = await pool.query(query, queryParams);
        const data = result.rows[0];
        if (!isAdmin) data.usersCount = 0; // Privacy guard

        res.json(data);
    } catch (err) {
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const getProjectList = async (req, res) => {
    const userId = req.user?.id || req.user?.userId;
    const role = (req.user?.role || 'USER').toUpperCase();

    try {
        const isAdmin = role === 'ADMIN';
        const query = isAdmin
            ? `SELECT id, title, status FROM projects ORDER BY created_at DESC`
            : `SELECT DISTINCT p.id, p.title, p.status FROM projects p
               WHERE p.owner_id = $1 OR p.manager_id = $1 OR p.technical_manager_id = $1
                  OR p.id IN (SELECT a.project_id FROM activities a JOIN tasks t ON a.id = t.activity_id WHERE t.assigned_to = $1)
               ORDER BY p.id DESC`;

        const result = await pool.query(query, isAdmin ? [] : [userId]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Error fetching projects" });
    }
};