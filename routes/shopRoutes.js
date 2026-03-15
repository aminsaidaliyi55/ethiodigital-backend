import express from "express";
import * as shopCtrl from "../controllers/shopController.js";
import { verifyToken, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Define roles allowed to access shop management
const SHOP_ACCESS = ["ADMIN","SUPERADMIN", "PROJECT_MANAGER"];
const SHOP_VIEW_ACCESS = ["ADMIN","SUPERADMIN",  "PROJECT_MANAGER", "SHOP_KEEPER"];

/**
 * AUTHENTICATION MIDDLEWARE
 */
router.use(verifyToken);

/**
 * SHOP ROUTES
 * Mounted at: /api/shops
 */

// GET /api/shops - Fetch all shops (Used for the dropdowns in your Product Ledger)
router.get("/", authorize(SHOP_VIEW_ACCESS), shopCtrl.getAllShops);

// GET /api/shops/:id - Get details for a specific shop
router.get("/:id", authorize(SHOP_VIEW_ACCESS), shopCtrl.getShopById);

// POST /api/shops - Create a new shop location
router.post("/", authorize(SHOP_ACCESS), shopCtrl.createShop);

// PUT /api/shops/:id - Update shop information (address, status, etc.)
router.put("/:id", authorize(SHOP_ACCESS), shopCtrl.updateShop);

// DELETE /api/shops/:id - Remove a shop from the system
router.delete("/:id", authorize(SHOP_ACCESS), shopCtrl.deleteShop);

export default router;