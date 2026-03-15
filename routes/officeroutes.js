import express from "express";
import {
    getOffices,
    createOffice,
    updateOffice,
    deleteOffice
} from "../controllers/office.controller.js";

const router = express.Router();

/**
 * @route   GET /api/offices
 * @desc    Fetch combined hierarchy from all 5 admin tables
 */
router.get("/", getOffices);

/**
 * @route   POST /api/offices
 * @desc    Insert a new record into the specific table (Federal/Regional/etc)
 */
router.post("/", createOffice);

/**
 * @route   PUT /api/offices/:id
 * @desc    Update record details in the respective table
 */
router.put("/:id", updateOffice);

/**
 * @route   DELETE /api/offices/:id
 * @desc    Remove record from the specific table
 */
router.delete("/:id", deleteOffice);

export default router;