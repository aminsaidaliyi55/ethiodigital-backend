import express from "express";
const router = express.Router();
import {
    createRequest,
    getAllRequests,
    updateRequestStatus,
    getMyRequests,
    deleteRequest,
    updateRequest
} from "../controllers/requestController.js";

import { verifyToken, authorize } from "../middleware/authMiddleware.js";

router.post("/", verifyToken, authorize(["CLIENT","ADMIN" ,"SuperAdmin", "SUPERADMIN", "MANAGER"]), createRequest);
router.get("/my-requests", verifyToken, authorize(["CLIENT","ADMIN" ,"SuperAdmin", "SUPERADMIN", "MANAGER"]), getMyRequests);
router.get("/", verifyToken, authorize(["ADMIN", "PROJECT_MANAGER","ADMIN" ,"SuperAdmin", "SUPERADMIN"]), getAllRequests);
router.put("/:id", verifyToken, authorize(["ADMIN", "CLIENT","ADMIN" ,"SuperAdmin", "SUPERADMIN", "MANAGER"]), updateRequest);
router.patch("/:id/status", verifyToken, authorize(["ADMIN", "PROJECT_MANAGER","ADMIN" ,"SuperAdmin", "SUPERADMIN", "MANAGER"]), updateRequestStatus);
router.delete("/:id", verifyToken, authorize(["ADMIN"]), deleteRequest);

export default router;