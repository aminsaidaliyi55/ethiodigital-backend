// roleroutes.js
import express from "express";
const router = express.Router();
import { updateRole, createRole, deleteRole, getRoles, getPermissions } from "../controllers/roleController.js";
import { verifyToken, authorize } from "../middleware/authMiddleware.js";

router.use(verifyToken);

router.get("/", getRoles);
router.get("/permissions", getPermissions);

// Ensure these match the UPPERCASE storage in your database
router.post("/", authorize(["SUPERADMIN"]), createRole);
router.put("/:id", authorize(["SUPERADMIN"]), updateRole);
router.delete("/:id", authorize(["SUPERADMIN"]), deleteRole);

export default router;