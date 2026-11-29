import multer from "multer";
import path from "path";
import crypto from "crypto";

const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif"
]);

const storage = multer.diskStorage({
    filename: (req, file, callback) => {
        const safeExt = path.extname(file.originalname || "").toLowerCase().replace(/[^a-z0-9.]/g, "");
        const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt || ".jpg"}`;
        callback(null, uniqueName);
    }
});

const fileFilter = (req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        return callback(new Error("Only image files (JPEG, PNG, WEBP, GIF) are allowed"), false);
    }
    callback(null, true);
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

export default upload;