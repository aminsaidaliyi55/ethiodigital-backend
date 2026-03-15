import express from "express";
const router = express.Router();
import {
    getShops,
    registerShop,
    updateShop,       // Ensure this is imported
    updateShopStatus,
    deleteShop
} from "../controllers/clientController.js";

router.get("/", getShops);
router.post("/register", registerShop);
router.put("/status/:id", updateShopStatus);
router.put("/:id", updateShop); // The route that was 404ing and is now 500ing
router.delete("/:id", deleteShop);

export default router;