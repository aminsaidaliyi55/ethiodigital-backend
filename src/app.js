import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import fs from 'fs';

// Route Imports
import authRoutes from "../routes/authRoutes.js";
import projectRoutes from "../routes/projectRoutes.js";
import roleRoutes from "../routes/roleroutes.js";
import userRoutes from "../routes/userRoutes.js";
import activityRoutes from "../routes/activityRoutes.js";
import taskRoutes from "../routes/taskRoutes.js";
import sidebarRoutes from "../routes/sidebarRoutes.js";
import categoryRoutes from '../routes/categoryRoutes.js';
import workLogRoutes from '../routes/workLogRoutes.js';
import financialRoutes from '../routes/financialRoutes.js';
import reportRoutes from "../routes/reportRoutes.js";
import notificationRoutes from '../routes/notificationRoutes.js';
import orgRoutes from "../routes/orgRoutes.js";
import clientRoutes from "../routes/clientRoutes.js";
import locationRoutes from "../routes/locationRoutes.js";
import dashboardRoutes from "../routes/dashboardRoutes.js";
import businessRoutes from '../routes/business.js';
import inspectionRoutes from '../routes/inspections.js';
import documentRoutes from '../routes/documentRoutes.js';
import officeRoutes from "../routes/officeroutes.js";

import inventoryRoutes from '../routes/inventoryRoutes.js';
import shopRoutes from "../routes/shopRoutes.js";
import verifyToken from "../middleware/authMiddleware.js";
import requestRoutes from "../routes/requestRoutes.js";
import orderRoutes from "../routes/orderRoutes.js";
import institutionRoutes from '../routes/institutionRoutes.js'; // Adjust path as needed
// ... inside createApp function
/**
 * BUSINESS & COMMERCE
 */
// ...
import { getGlobalSummary } from "../controllers/financialController.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure upload directory exists
const uploadPath = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

const createApp = () => {
    const app = express();

    // 1. MIDDLEWARE
    app.use(cors({
        origin: "http://localhost:5173",
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true
    }));

    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));

    // Static Files
    app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

    // 2. API ROUTES

    /**
     * BUSINESS & COMMERCE
     * This section handles the data for your frontend /business/shops route
     */
    app.use('/api', institutionRoutes);
    app.use("/api/inventory", inventoryRoutes);
    app.use("/api/requests", verifyToken, requestRoutes);
    app.use("/api/orders", verifyToken, orderRoutes);
    app.use("/api/shops", shopRoutes);
    app.use("/api/inventory", inventoryRoutes);
    app.use("/api/shops", shopRoutes); // This is what ProductService.js calls for getShops()
    app.use("/api/categories", categoryRoutes);
    app.use("/api/business", businessRoutes);
    app.use("/api/inspections", inspectionRoutes);

    // Identity & Access
    app.use("/api/auth", authRoutes);
    app.use("/api/roles", roleRoutes);
    app.use("/api/users", userRoutes);
    app.use("/api/org", orgRoutes);
    app.use("/api/offices", officeRoutes);

    // Project Management
    app.use("/api/projects", projectRoutes);
    app.use("/api/activities", activityRoutes);
    app.use("/api/tasks", taskRoutes);
    app.use("/api/work-logs", workLogRoutes);

    // CRM & Communication
    app.use("/api/clients", clientRoutes);
    app.use("/api/notifications", notificationRoutes);
    app.use('/api/documents', documentRoutes);

    // Data & Reports
    app.use("/api/dashboard", dashboardRoutes);
    app.use("/api/reports", reportRoutes);
    app.use("/api/locations", locationRoutes);
    app.use("/api/summary", getGlobalSummary);
    app.use("/api/sidebar", sidebarRoutes);
    app.use("/api/finance", financialRoutes);

    // 3. 404 HANDLER (Catch-all for undefined API routes)
    app.use("*", (req, res) => {
        res.status(404).json({
            success: false,
            message: `Route ${req.originalUrl} not found on this server`
        });
    });

    return app;
};

export default createApp;