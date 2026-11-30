import crypto from "crypto";
import fs from "fs";
import path from "path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import "dotenv/config";
import connectDB from "./config/mongodb.js";
import connectCloudinary from "./config/cloudinary.js";
import { createUpstashStore } from "./utils/upstashRateLimitStore.js";
import userRouter from "./routes/userRoute.js";
import productRouter from "./routes/productRoute.js";
import cartRouter from "./routes/cartRoute.js";
import orderRouter from "./routes/orderRoute.js";

const app = express();
const port = process.env.PORT || 4000;

app.set("trust proxy", 1);

const logStructured = (level, message, meta = {}) => {
    console.log(
        JSON.stringify({
            timestamp: new Date().toISOString(),
            level,
            message,
            ...meta
        })
    );
};

const runOptionalAwsSecrets = async () => {
    const awsSecretsPath = path.resolve("config/awsSecrets.js");
    if (!fs.existsSync(awsSecretsPath)) return;
    const { loadAwsSecrets } = await import("./config/awsSecrets.js");
    if (typeof loadAwsSecrets === "function") {
        await loadAwsSecrets();
    }
};

const validateCoreEnv = () => {
    const missing = ["MONGODB_URI", "JWT_SECRET"].filter(
        (key) => !process.env[key] || !String(process.env[key]).trim()
    );
    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
    }
};

const normalizeOrigin = (value = "") => value.trim().replace(/\/+$/, "");

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalizedIncoming = normalizeOrigin(origin);

        if (allowedOrigins.length === 0) {
            return process.env.NODE_ENV !== "production"
                ? callback(null, true)
                : callback(new Error("Not allowed by CORS"));
        }

        if (allowedOrigins.includes(normalizedIncoming)) {
            return callback(null, true);
        }

        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "token", "X-Request-Id"]
};

const API_WINDOW_MS = 15 * 60 * 1000;
const parsedApiMax = Number.parseInt(process.env.API_RATE_LIMIT_MAX || "", 10);
const API_MAX_REQUESTS = Number.isInteger(parsedApiMax) && parsedApiMax > 0 ? parsedApiMax : 250;

const apiStore = createUpstashStore({
    prefix: "easybuy:rl:api:",
    windowMs: API_WINDOW_MS
});

const apiLimiter = rateLimit({
    windowMs: API_WINDOW_MS,
    max: API_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    ...(apiStore ? { store: apiStore } : {}),
    validate: {
        xForwardedForHeader: false,
        default: false
    },
    skip: (req) =>
        req.method === "GET" ||
        req.method === "HEAD" ||
        req.method === "OPTIONS" ||
        req.originalUrl.startsWith("/api/cart"),
    message: { success: false, message: "Too many requests. Please slow down." }
});

let servicesReady = false;
let initPromise = null;

const initializeServices = async () => {
    if (servicesReady) return;
    if (!initPromise) {
        initPromise = (async () => {
            await runOptionalAwsSecrets();
            validateCoreEnv();
            await connectDB();
            connectCloudinary();
            servicesReady = true;
        })().catch((err) => {
            initPromise = null;
            throw err;
        });
    }
    return initPromise;
};

app.use((req, res, next) => {
    const incomingId = req.headers["x-request-id"];
    const requestId =
        typeof incomingId === "string" && incomingId.trim()
            ? incomingId.trim().slice(0, 128)
            : crypto.randomUUID();

    req.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);
    req.log = {
        info: (msg, meta) =>
            logStructured("info", msg, { requestId, path: req.originalUrl, method: req.method, ...meta }),
        warn: (msg, meta) =>
            logStructured("warn", msg, { requestId, path: req.originalUrl, method: req.method, ...meta }),
        error: (msg, meta) =>
            logStructured("error", msg, { requestId, path: req.originalUrl, method: req.method, ...meta })
    };
    next();
});

app.use(helmet());
app.use(cors(corsOptions));

app.use((req, res, next) => {
    if (servicesReady) return next();
    initializeServices().then(() => next()).catch(next);
});

app.use(express.json({ limit: "10kb" }));
app.use("/api", apiLimiter);

app.use("/api/user", userRouter);
app.use("/api/product", productRouter);
app.use("/api/cart", cartRouter);
app.use("/api/order", orderRouter);

app.get("/", (req, res) => {
    res.send("API Working");
});

app.use((req, res) => {
    return res.status(404).json({
        success: false,
        message: "Route not found",
        requestId: req.requestId
    });
});

app.use((err, req, res, next) => {
    const requestId = req.requestId;

    if (err?.message === "Not allowed by CORS") {
        req.log?.warn("CORS blocked", { origin: req.headers.origin });
        return res.status(403).json({
            success: false,
            message: "Origin not allowed by CORS",
            requestId
        });
    }

    if (err?.type === "entity.too.large" || err?.status === 413) {
        req.log?.warn("Request payload too large");
        return res.status(413).json({
            success: false,
            message: "Request payload exceeds size limit",
            requestId
        });
    }

    if (err?.type === "entity.parse.failed") {
        req.log?.warn("Malformed JSON body");
        return res.status(400).json({
            success: false,
            message: "Invalid JSON payload",
            requestId
        });
    }

    req.log?.error("Unhandled server error", {
        error: err?.message || "Unknown error"
    });

    return res.status(500).json({
        success: false,
        message: "Internal server error",
        requestId
    });
});

if (!process.env.VERCEL) {
    initializeServices()
        .then(() => {
            const server = app.listen(port, () =>
                logStructured("info", `Server started on PORT : ${port}`)
            );

            const shutdown = async (signal) => {
                logStructured("info", `${signal} received. Closing server...`);
                server.close(async () => {
                    try {
                        if (mongoose.connection.readyState === 1) {
                            await mongoose.connection.close();
                        }
                    } finally {
                        process.exit(0);
                    }
                });
            };

            process.on("SIGTERM", () => shutdown("SIGTERM"));
            process.on("SIGINT", () => shutdown("SIGINT"));
        })
        .catch((err) => {
            logStructured("error", "Failed to start server", { error: err.message });
            process.exit(1);
        });
}

export default app;