import { v2 as cloudinary } from "cloudinary";
import connectCloudinary from "../config/cloudinary.js";

const sanitizePublicIdPart = (val) =>
    String(val || "user")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 64) || "user";

export const uploadAvatarToCloudinary = async (imageUrl, userKey) => {
    const cleanUrl = typeof imageUrl === "string" ? imageUrl.trim() : "";
    if (!cleanUrl) return null;

    connectCloudinary();

    const safeKey = sanitizePublicIdPart(userKey);
    const result = await cloudinary.uploader.upload(cleanUrl, {
        folder: "easybuy/avatars",
        public_id: `avatar_${safeKey}`,
        overwrite: true,
        resource_type: "image",
        transformation: [{ width: 300, height: 300, crop: "fill", gravity: "face" }]
    });

    return result.secure_url;
};