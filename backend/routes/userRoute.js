import express from "express";
import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";
import redis from "../config/redis.js";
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

const createLimiter = ({ windowMs, max, prefix, message }) => {
    const options = {
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message }
    };

    if (redis) {
        options.store = new RedisStore({
            prefix,
            sendCommand: async (...args) => {
                const [command, ...rest] = args;
                return redis.call(command, ...rest);
            }
        });
    }

    return rateLimit(options);
};

const adminAuthLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 3,
    prefix: "easybuy:rl:admin:",
    message: "Too many admin login attempts. Try again after 15 minutes."
});

const userAuthLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    prefix: "easybuy:rl:user:",
    message: "Too many login attempts. Try again after 15 minutes."
});

const googleAuthLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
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