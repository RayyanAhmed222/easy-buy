import jwt from "jsonwebtoken";
import userModel from "../models/userModel.js";

const extractToken = (req) => {
    if (req.headers.token) {
        return String(req.headers.token).trim();
    }
    if (req.headers.authorization?.startsWith("Bearer ")) {
        return req.headers.authorization.slice(7).trim();
    }
    return "";
};

const adminAuth = async (req, res, next) => {
    try {
        const token = extractToken(req);
        if (!token) {
            return res.status(401).json({ success: false, message: "Not Authorized. Login Again" });
        }

        if (!process.env.JWT_SECRET) {
            console.error("Missing JWT_SECRET environment variable");
            return res.status(500).json({
                success: false,
                message: "Server authentication configuration error"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.purpose === "mfa_challenge") {
            return res.status(401).json({ success: false, message: "Complete MFA verification first" });
        }

        const user = await userModel.findById(decoded.id).select("role mfaEnabled");
        if (!user) {
            return res.status(401).json({ success: false, message: "User not found" });
        }

        if (user.role !== "admin") {
            return res.status(403).json({ success: false, message: "Forbidden: Admin access required" });
        }

        if (!user.mfaEnabled) {
            return res.status(403).json({
                success: false,
                message: "MFA must be enabled for admin access"
            });
        }

        req.userId = user._id;
        req.userRole = user.role;
        next();
    } catch (error) {
        console.log(error);
        return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }
};

export default adminAuth;