import express from "express";
import authController from "../controllers/authController.js";
import authMiddleware from "../middlewares/authMiddleware.js";

const router = express.Router();
// Authentication routes
router.post("/register", authController.register);
router.post("/login", authController.login);
// OTP verification routes
router.post("/verify-otp", authController.verifyOTP);
router.post("/resend-otp", authController.resendOTP);
router.get("/verify", authMiddleware, authController.verify);

export default router;
