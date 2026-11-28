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

const createLimiter = ({
    windowMs = AUTH_WINDOW_MS,
    max,
    prefix,
    message,
    skipSuccessfulRequests = false
}) => {
    const store = createUpstashStore({ prefix, windowMs });

    return rateLimit({
        windowMs,
        max,
        skipSuccessfulRequests,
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
    skipSuccessfulRequests: true,
    message: "Too many failed admin login attempts. Try again after 15 minutes."
});

const loginLimiter = createLimiter({
    windowMs: AUTH_WINDOW_MS,
    max: 5,
    prefix: "easybuy:rl:login:",
    skipSuccessfulRequests: true,
    message: "Too many failed login attempts. Try again after 15 minutes."
});

const signupLimiter = createLimiter({
    windowMs: AUTH_WINDOW_MS,
    max: 5,
    prefix: "easybuy:rl:signup:",
    message: "Too many sign-up attempts. Try again after 15 minutes."
});

const resetPasswordLimiter = createLimiter({
    windowMs: AUTH_WINDOW_MS,
    max: 5,
    prefix: "easybuy:rl:reset:",
    message: "Too many password reset attempts. Try again after 15 minutes."
});

const googleAuthLimiter = createLimiter({
    windowMs: AUTH_WINDOW_MS,
    max: 5,
    prefix: "easybuy:rl:google:",
    skipSuccessfulRequests: true,
    message: "Too many Google sign-in attempts. Try again after 15 minutes."
});

userRouter.post("/google-login", googleAuthLimiter, googleLogin);
userRouter.post("/register", signupLimiter, registerUser);
userRouter.post("/verify-signup-pin", signupLimiter, verifySignupPin);
userRouter.post("/login", loginLimiter, loginUser);

userRouter.post("/forgot-password", resetPasswordLimiter, forgotPassword);
userRouter.post("/verify-reset-pin", resetPasswordLimiter, verifyResetPin);
userRouter.post("/reset-password", resetPasswordLimiter, resetPassword);

userRouter.post("/admin", adminAuthLimiter, adminLogin);
userRouter.post("/mfa/verify", adminAuthLimiter, verifyLoginMfa);

userRouter.post("/mfa/setup", adminAuth, setupMfa);
userRouter.post("/mfa/enable", adminAuth, enableMfa);

userRouter.get("/profile", auth, getProfile);
userRouter.put("/profile", auth, updateProfile);

export default userRouter;