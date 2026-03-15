import express from "express";
import {
    createOrder,
    getOrders,
    updateOrderStatus,
    updateOrderPayment,
    updateOrderReceipt,
    updateOrderManifest // <--- MAKE SURE THIS IS HERE

} from "../controllers/orderController.js";
import { verifyToken, authorize } from "../middleware/authMiddleware.js";
import upload from "../middleware/upload.js";

const router = express.Router();

// @desc    Get all orders (Ledger View)
router.get("/",
    verifyToken,
    authorize(["ADMIN", "SUPERADMIN", "MANAGER"]),
    getOrders
);

// @desc    Create a new order (Digital Register Checkout)
router.post("/",
    verifyToken,
    createOrder
);

// @desc    Update status (Ledger Approval/Lifecycle)
router.patch("/:id/status",
    verifyToken,
    authorize(["ADMIN", "SUPERADMIN"]),
    updateOrderStatus
);

// @desc    Update payment method/cashier/bank (from the View Modal)
router.patch("/payment/:id",
    verifyToken,
    authorize(["ADMIN", "SUPERADMIN", "MANAGER"]),
    updateOrderPayment
);

// @desc    Upload Bank Transfer Receipt
// Matches frontend call: PATCH /api/orders/:id/receipt
router.patch("/:id/receipt",
    verifyToken,
    authorize(["ADMIN", "SUPERADMIN", "MANAGER"]),
    upload.single("receipt"),
    updateOrderReceipt
);
// @desc    Dispatch shipment (Specialized logistics manifest)
// Matches frontend: PATCH /api/orders/:id/dispatch
router.patch("/:id/dispatch",
    verifyToken,
    authorize(["ADMIN", "SUPERADMIN", "SuperAdmn","MANAGER"]),
    updateOrderManifest
);
export default router;