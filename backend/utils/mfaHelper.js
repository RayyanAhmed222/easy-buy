import crypto from "crypto";
import speakeasy from "speakeasy";
import QRCode from "qrcode";

const getEncryptionKey = () => {
    const rawKey = (process.env.MFA_ENCRYPTION_KEY || process.env.JWT_SECRET || "").trim();
    if (!rawKey) {
        throw new Error("Missing MFA_ENCRYPTION_KEY or JWT_SECRET for MFA secret encryption");
    }
    return crypto.createHash("sha256").update(rawKey).digest();
};

export const encryptSecret = (plainText) => {
    if (typeof plainText !== "string" || !plainText) {
        throw new Error("Invalid MFA secret plain text");
    }

    const iv = crypto.randomBytes(12);
    const key = getEncryptionKey();
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
};

export const decryptSecret = (cipherText) => {
    if (typeof cipherText !== "string") {
        throw new Error("Invalid encrypted MFA secret format");
    }

    const parts = cipherText.split(":");
    if (parts.length !== 3 || parts.some((part) => !part)) {
        throw new Error("Malformed encrypted MFA secret");
    }

    const [ivHex, authTagHex, encryptedHex] = parts;
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(authTagHex, "hex");
    const encrypted = Buffer.from(encryptedHex, "hex");

    if (iv.length !== 12 || authTag.length !== 16 || encrypted.length === 0) {
        throw new Error("Invalid MFA secret cipher parameters");
    }

    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
};

export const generateTotpSetup = async (email, appName = "StoreAdmin") => {
    const cleanEmail = String(email || "").trim();
    if (!cleanEmail) {
        throw new Error("Email is required to generate TOTP setup");
    }

    const secret = speakeasy.generateSecret({
        name: `${appName} (${cleanEmail})`,
        length: 20
    });
    const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);

    return {
        base32: secret.base32,
        qrCodeDataUrl
    };
};

export const verifyTotpToken = (base32Secret, token) => {
    const cleanToken = String(token ?? "").trim();
    if (!base32Secret || !/^\d{6}$/.test(cleanToken)) {
        return false;
    }

    return speakeasy.totp.verify({
        secret: base32Secret,
        encoding: "base32",
        token: cleanToken,
        window: 1
    });
};