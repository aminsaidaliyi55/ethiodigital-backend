import express from "express";
import {
    register,
    login,
    me,
    getRegistrationOptions,
    verifyRegistration,
    getLoginOptions,
    verifyBiometricLogin
} from "../controllers/authController.js";

/**
 * ✅ Middleware Import
 * Extracts the Bearer token and attaches user data to req.user
 */
import { verifyToken as auth } from "../middleware/auth.js";

const router = express.Router();

// ========================
// PUBLIC ROUTES
// ========================
router.post("/register", register);
router.post("/login", login);

/**
 * Biometric Login Flow (Public)
 * 1. Request options based on phone number
 * 2. Verify the signed assertion from the device
 */
router.post("/biometric/login-options", getLoginOptions);
router.post("/biometric/login-verify", verifyBiometricLogin);

// ========================
// PRIVATE ROUTES (Required Auth)
// ========================
router.get("/me", auth, me);

/**
 * Biometric Registration Flow (Private)
 * User must be logged in with phone/password to "enroll" a fingerprint.
 */
router.get("/biometric/register-options", auth, getRegistrationOptions);
router.post("/biometric/register-verify", auth, verifyRegistration);

export default router;