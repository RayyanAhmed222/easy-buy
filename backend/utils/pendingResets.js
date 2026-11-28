import redis from "../config/redis.js";

const localResets = new Map();
const RESET_PREFIX = "easybuy:reset:";

const getKey = (email) => `${RESET_PREFIX}${email.trim().toLowerCase()}`;

export const setPendingReset = async (email, data, ttlMs = 10 * 60 * 1000) => {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) return;

    const ttlSeconds = Math.max(1, Math.ceil(ttlMs / 1000));
    const expiresAt = Date.now() + ttlMs;
    const payload = {
        ...data,
        email: normalizedEmail,
        attempts: data.attempts ?? 0,
        expiresAt
    };

    if (redis) {
        await redis.set(getKey(normalizedEmail), payload, { ex: ttlSeconds });
        return;
    }

    localResets.set(normalizedEmail, payload);
};

export const getPendingReset = async (email) => {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) return null;

    if (redis) {
        const record = await redis.get(getKey(normalizedEmail));
        if (!record) return null;
        return typeof record === "string" ? JSON.parse(record) : record;
    }

    const record = localResets.get(normalizedEmail);
    if (!record) return null;

    if (Date.now() > record.expiresAt) {
        localResets.delete(normalizedEmail);
        return null;
    }

    return record;
};

export const incrementResetAttempts = async (email) => {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) return null;

    const record = await getPendingReset(normalizedEmail);
    if (!record) return null;

    record.attempts = (record.attempts || 0) + 1;

    if (redis) {
        const remainingSeconds = record.expiresAt
            ? Math.max(1, Math.ceil((record.expiresAt - Date.now()) / 1000))
            : 600;
        await redis.set(getKey(normalizedEmail), record, { ex: remainingSeconds });
        return record;
    }

    localResets.set(normalizedEmail, record);
    return record;
};

export const deletePendingReset = async (email) => {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) return;

    if (redis) {
        await redis.del(getKey(normalizedEmail));
        return;
    }

    localResets.delete(normalizedEmail);
};