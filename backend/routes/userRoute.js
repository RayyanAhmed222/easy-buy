import express from "express";
import rateLimit from "express-rate-limit";
import { createUpstashStore } from "../utils/upstashRateLimitStore.js";
import {
    googleLogin,
    loginUser,
    registerUser,
    verifySignupPin,
    forgotPassword,
    verifyResetPin,
    resetPassword,
    adminLogin,
    setupMfa,
    enableMfa,
    verifyLoginMfa,
    getProfile,
    updateProfile
} from "../controllers/userController.js";
import auth from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";

const userRouter = express.Router();

const AUTH_WINDOW_MS = 15 * 60 * 1000;

const createLimiter = ({ windowMs = AUTH_WINDOW_MS, max, prefix, message }) => {
    const store = createUpstashStore({ prefix, windowMs });

    return rateLimit({
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        ...(store ? { store } : {}),
        message: { success: false, message }
    });
};

const adminAuthLimiter = createLimiter({
    windowMs: AUTH_WINDOW_MS,
    max: 3,
    prefix: "easybuy:rl:admin:",
    message: "Too many admin login attempts. Try again after 15 minutes."
});

const userAuthLimiter = createLimiter({
    windowMs: AUTH_WINDOW_MS,
    max: 5,
    prefix: "easybuy:rl:user:",
    message: "Too many login attempts. Try again after 15 minutes."
});

const googleAuthLimiter = createLimiter({
    windowMs: AUTH_WINDOW_MS,
    max: 5,
    prefix: "easybuy:rl:google:",
    message: "Too many Google sign-in attempts. Try again after 15 minutes."
});

userRouter.post("/google-login", googleAuthLimiter, googleLogin);
userRouter.post("/register", userAuthLimiter, registerUser);
userRouter.post("/verify-signup-pin", userAuthLimiter, verifySignupPin);
userRouter.post("/login", userAuthLimiter, loginUser);

userRouter.post("/forgot-password", userAuthLimiter, forgotPassword);
userRouter.post("/verify-reset-pin", userAuthLimiter, verifyResetPin);
userRouter.post("/reset-password", userAuthLimiter, resetPassword);

userRouter.post("/admin", adminAuthLimiter, adminLogin);
userRouter.post("/mfa/verify", adminAuthLimiter, verifyLoginMfa);

userRouter.post("/mfa/setup", adminAuth, setupMfa);
userRouter.post("/mfa/enable", adminAuth, enableMfa);

userRouter.get("/profile", auth, getProfile);
userRouter.put("/profile", auth, updateProfile);

export default userRouter;