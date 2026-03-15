import express from "express";
import * as financeCtrl from "../controllers/financialController.js";
import pool from "../db.js";
import { verifyToken, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Role definitions based on your Sidebar configuration
const FINANCE_ACCESS = ["ADMIN", "PROJECT_MANAGER", "PROJECT OWNER"];
const STAFF_ACCESS = ["ADMIN", "PROJECT_MANAGER"]; // Restricted actions

// Apply Token Verification to ALL finance routes
router.use(verifyToken);

/**
 * GLOBAL DASHBOARD
 */
router.get("/summary", authorize(FINANCE_ACCESS), financeCtrl.getGlobalSummary);

/**
 * BUDGET MANAGEMENT
 */
router.get("/budget/project/:projectId", authorize(FINANCE_ACCESS), financeCtrl.getProjectBudgetSummary);
router.put("/budget/project/:projectId", authorize(STAFF_ACCESS), financeCtrl.updateProjectBudget);

/**
 * EXPENSE MANAGEMENT
 */
router.post("/expenses", authorize(FINANCE_ACCESS), financeCtrl.addExpense);
router.delete("/expenses/:id", authorize(STAFF_ACCESS), financeCtrl.deleteExpense);

router.get("/expenses/project/:projectId", authorize(FINANCE_ACCESS), async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT e.*, t.title as task_name
             FROM expenses e
                      LEFT JOIN tasks t ON e.task_id = t.id
             WHERE e.project_id = $1
             ORDER BY e.date DESC`,
            [req.params.projectId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch project expenses" });
    }
});

/**
 * INVOICE MANAGEMENT
 */
router.post("/invoices/generate", authorize(STAFF_ACCESS), financeCtrl.generateMilestoneInvoice);

router.get("/invoices/project/:projectId", authorize(FINANCE_ACCESS), async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT i.*, a.description as milestone_name
             FROM invoices i
                      JOIN activities a ON i.activity_id = a.id
             WHERE i.project_id = $1
             ORDER BY i.id DESC`,
            [req.params.projectId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch project invoices" });
    }
});

/**
 * STATUS & PAYMENT UPDATES
 */
router.patch("/invoices/:id/status", authorize(STAFF_ACCESS), financeCtrl.updateInvoiceStatus);
router.patch("/activities/:id/payment-status", authorize(STAFF_ACCESS), financeCtrl.updateActivityPaymentStatus);

export default router;