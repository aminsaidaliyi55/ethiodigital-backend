// import express from "express";
// import * as prodCtrl from "../controllers/productController.js";
// import { verifyToken, authorize } from "../middleware/authMiddleware.js";
// import {getProducts} from "../controllers/inventoryController.js";
//
// const router = express.Router();
//
// const INVENTORY_ACCESS = ["ADMIN", "PROJECT_MANAGER", "SHOP_KEEPER"];
//
// router.use(verifyToken);
//
// router.get("/", authorize(INVENTORY_ACCESS), prodCtrl.getProducts);
// router.post("/order", authorize(INVENTORY_ACCESS), prodCtrl.createInventoryOrder);
//
// export default router;