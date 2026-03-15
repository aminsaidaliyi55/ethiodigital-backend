import pool from '../db.js';

// HELPER: Insert audit logs
const logActivity = async (userId, action, entity, entityId) => {
    try {
        await pool.query(
            `INSERT INTO audit_logs (user_id, action, entity, entity_id) 
             VALUES ($1, $2, $3, $4)`,
            [userId, action, entity, entityId]
        );
    } catch (err) {
        console.error("Audit Logging Error:", err.message);
    }
};

/**
 * BUDGETS
 */

// GET: Summary for a specific project (Budget vs Spent)
export const getProjectBudgetSummary = async (req, res) => {
    const { projectId } = req.params;
    try {
        const budgetRes = await pool.query(
            "SELECT total_budget FROM project_budgets WHERE project_id = $1",
            [projectId]
        );

        const expenseRes = await pool.query(
            "SELECT COALESCE(SUM(amount), 0) as total_spent FROM expenses WHERE project_id = $1",
            [projectId]
        );

        const totalBudget = budgetRes.rows[0]?.total_budget || 0;
        const totalSpent = parseFloat(expenseRes.rows[0].total_spent);

        res.json({
            budget: { total_budget: totalBudget },
            totalSpent: totalSpent,
            remaining: totalBudget - totalSpent
        });
    } catch (err) {
        console.error("Budget Summary Error:", err);
        res.status(500).json({ error: "Internal server error fetching budget summary" });
    }
};

// PUT: Update or initialize project budget
export const updateProjectBudget = async (req, res) => {
    const { projectId } = req.params;
    const { total_budget } = req.body;
    const userId = req.user?.id || req.user?.userId;

    const budgetValue = parseFloat(total_budget);
    if (isNaN(budgetValue) || budgetValue < 0) {
        return res.status(400).json({ error: "Valid total budget is required and cannot be negative" });
    }

    try {
        const result = await pool.query(
            `INSERT INTO project_budgets (project_id, total_budget)
             VALUES ($1, $2) ON CONFLICT (project_id) 
             DO UPDATE SET total_budget = EXCLUDED.total_budget RETURNING *`,
            [projectId, budgetValue]
        );

        // --- AUDIT LOG ---
        await logActivity(userId, 'UPDATE', 'Project Budget', projectId);

        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/**
 * EXPENSES
 */

// POST: Log a new expense
export const addExpense = async (req, res) => {
    const { projectId, taskId, amount, description, category, date } = req.body;
    const userId = req.user?.id || req.user?.userId;

    if (!amount || amount <= 0) {
        return res.status(400).json({ error: "Amount must be greater than zero" });
    }

    try {
        const result = await pool.query(
            `INSERT INTO expenses (project_id, task_id, amount, description, category, date)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [projectId, taskId || null, amount, description, category, date || new Date()]
        );

        const newExpense = result.rows[0];

        // --- AUDIT LOG ---
        await logActivity(userId, 'CREATE', 'Expense', newExpense.id);

        res.status(201).json(newExpense);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// DELETE: Remove an expense log
export const deleteExpense = async (req, res) => {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId;

    try {
        const result = await pool.query("DELETE FROM expenses WHERE id = $1 RETURNING *", [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Expense record not found" });
        }

        // --- AUDIT LOG ---
        await logActivity(userId, 'DELETE', 'Expense', id);

        res.json({ message: "Expense record deleted successfully", deleted: result.rows[0] });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/**
 * INVOICES
 */

export const generateMilestoneInvoice = async (req, res) => {
    const { project_id, activity_id } = req.body;
    const userId = req.user?.id || req.user?.userId;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const checkExisting = await client.query(
            "SELECT id FROM invoices WHERE activity_id = $1",
            [activity_id]
        );

        if (checkExisting.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                error: "Conflict: An invoice has already been generated for this milestone."
            });
        }

        const dataRes = await client.query(
            `SELECT a.weight, b.total_budget
             FROM activities a
             INNER JOIN project_budgets b ON a.project_id = b.project_id
             WHERE a.id = $1`,
            [activity_id]
        );

        const data = dataRes.rows[0];
        if (!data) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: "Milestone or associated Project Budget not found." });
        }

        const totalBudget = parseFloat(data.total_budget);
        const weight = parseFloat(data.weight);
        const invoiceAmount = (weight / 100) * totalBudget;

        const result = await client.query(
            `INSERT INTO invoices (project_id, activity_id, amount, status, created_at)
             VALUES ($1, $2, $3, $4, NOW()) RETURNING *`,
            [project_id, activity_id, invoiceAmount, 'Sent']
        );

        const newInvoice = result.rows[0];

        // --- AUDIT LOG ---
        // Note: Using client.query here to keep it within the transaction
        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES ($1, $2, $3, $4)`,
            [userId, 'CREATE', 'Invoice', newInvoice.id]
        );

        await client.query('COMMIT');
        res.status(201).json(newInvoice);

    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Invoice Gen Error:", err);
        res.status(500).json({ error: "Database error during invoice generation." });
    } finally {
        client.release();
    }
};

/**
 * STATUS UPDATES
 */

export const updateInvoiceStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user?.id || req.user?.userId;

    try {
        const result = await pool.query(
            "UPDATE invoices SET status = $1 WHERE id = $2 RETURNING *",
            [status, id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Invoice record not found." });
        }

        // --- AUDIT LOG ---
        await logActivity(userId, 'UPDATE_STATUS', 'Invoice', id);

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Update Invoice Error:", err);
        res.status(500).json({ error: "Failed to update invoice status." });
    }
};

export const updateActivityPaymentStatus = async (req, res) => {
    const { id } = req.params;
    const { payment_status } = req.body;
    const userId = req.user?.id || req.user?.userId;

    try {
        const result = await pool.query(
            "UPDATE activities SET payment_status = $1 WHERE id = $2 RETURNING *",
            [payment_status, id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Activity record not found." });
        }

        // --- AUDIT LOG ---
        await logActivity(userId, 'UPDATE_PAYMENT', 'Activity', id);

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Update Activity Payment Error:", err);
        res.status(500).json({ error: "Failed to update activity payment status." });
    }
};

export const getGlobalSummary = async (req, res) => {
    try {
        const query = `
            SELECT
                    (SELECT COUNT(*)::INT FROM projects WHERE status = 'active') as "projectsCount",
                    (SELECT COUNT(*)::INT FROM users) as "usersCount",
                    (SELECT COALESCE(SUM(total_budget), 0)::FLOAT FROM project_budgets) as "totalBudget",
                    (SELECT COALESCE(SUM(amount), 0)::FLOAT FROM invoices) as "totalInvoiced",
                    (SELECT COALESCE(SUM(amount), 0)::FLOAT FROM invoices WHERE status = 'Paid') as "totalPaid"
        `;

        const result = await pool.query(query);
        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error("CRITICAL SQL ERROR:", error.message);
        res.status(500).json({ message: "Internal Server Error" });
    }
};