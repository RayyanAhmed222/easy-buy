import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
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

// Behind Vercel / reverse proxy so real client IP is used by rate limiter
app.set("trust proxy", 1);

connectDB();
connectCloudinary();

const API_WINDOW_MS = 15 * 60 * 1000;
const apiStore = createUpstashStore({
    prefix: "easybuy:rl:api:",
    windowMs: API_WINDOW_MS
});

const apiLimiter = rateLimit({
    windowMs: API_WINDOW_MS,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
    ...(apiStore ? { store: apiStore } : {}),
    message: { success: false, message: "Too many requests. Please slow down." }
});

app.use(express.json({ limit: "10kb" }));
app.use(cors());
app.use("/api", apiLimiter);

app.use("/api/user", userRouter);
app.use("/api/product", productRouter);
app.use("/api/cart", cartRouter);
app.use("/api/order", orderRouter);

app.get("/", (req, res) => {
    res.send("API Working");
});

if (!process.env.VERCEL) {
    app.listen(port, () => console.log("Server started on PORT : " + port));
}

export default app;