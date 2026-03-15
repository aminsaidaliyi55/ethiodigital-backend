import express from "express";
import {
    getSubStructures,
    createSubStructure,
    deleteSubStructure,
    updateSubStructure,
    uploadInstitutionDocument
} from "../controllers/institutionController.js";
import { verifyToken } from "../middleware/authMiddleware.js";
import upload from "../middleware/upload.js";

const router = express.Router();

// Fetching hierarchy (using 'all' as a generic ID for federal view)
router.get("/institutions/:id/sub-structures", verifyToken, getSubStructures);

// Create and Delete
router.post("/sub-structures", verifyToken, createSubStructure);
router.delete("/sub-structures/:id", verifyToken, deleteSubStructure);

// Upload Document (Now properly imported)
router.patch("/institutions/:id/document",
    verifyToken,
    upload.single("document"),
    uploadInstitutionDocument
);
router.put("/sub-structures/:id", verifyToken, updateSubStructure);

export default router;