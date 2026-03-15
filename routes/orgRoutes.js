import express from "express";
import {
    getOrgStructure,
    registerOrgUnit,
    updateOrgUnit,
    deleteOrgUnit,
    getUnitDetails,
    getUnitPersonnel,
    assignLeadership,
    unassignPersonnel
} from "../controllers/orgController.js";

const router = express.Router();

router.get("/structure", getOrgStructure);
router.post("/register", registerOrgUnit);
router.put("/:id", updateOrgUnit);
router.delete("/:id", deleteOrgUnit);
router.get("/details/:id", getUnitDetails);
router.get("/personnel/:id", getUnitPersonnel);
router.post("/assign-leadership", assignLeadership);
router.post("/unassign-personnel", unassignPersonnel);

export default router;