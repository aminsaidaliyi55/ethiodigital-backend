
import express from "express";
import {
    getFederals, getRegions, getZones, getWoredas, getKebeles
} from "../controllers/locationController.js";

const router = express.Router();

router.get("/federals", getFederals);
router.get("/regions", getRegions);
router.get("/zones", getZones);
router.get("/woredas", getWoredas);
router.get("/kebeles", getKebeles);

export default router;