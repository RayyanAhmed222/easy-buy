import redis from "../config/redis.js";

const localResets = new Map();
const RESET_PREFIX = "easybuy:reset:";

const normalizeEmail = (email) =>
    typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;

const getKey = (email) => `${RESET_PREFIX}${email}`;

const getRemainingSeconds = async (key, expiresAt) => {
    if (redis) {
        const pttl = await redis.pttl(key);
        if (typeof pttl === "number" && pttl > 0) {
            return Math.max(1, Math.ceil(pttl / 1000));
        }
    }
    if (expiresAt) {
        return Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
    }
    return 600;
};

export const setPendingReset = async (email, data, ttlMs = 10 * 60 * 1000) => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return;

    const safeTtlMs = Math.max(1000, Number(ttlMs) || 10 * 60 * 1000);
    const ttlSeconds = Math.max(1, Math.ceil(safeTtlMs / 1000));
    const expiresAt = Date.now() + safeTtlMs;
    const payload = {
        ...data,
        email: normalizedEmail,
        attempts: Number(data?.attempts) || 0,
        expiresAt
    };

    if (redis) {
        await redis.set(getKey(normalizedEmail), payload, { ex: ttlSeconds });
        return;
    }

    localResets.set(normalizedEmail, payload);
};

export const getPendingReset = async (email) => {
    const normalizedEmail = normalizeEmail(email);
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
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return null;

    const record = await getPendingReset(normalizedEmail);
    if (!record) return null;

    const updated = {
        ...record,
        attempts: (Number(record.attempts) || 0) + 1
    };

    if (redis) {
        const key = getKey(normalizedEmail);
        const remainingSeconds = await getRemainingSeconds(key, updated.expiresAt);
        await redis.set(key, updated, { ex: remainingSeconds });
        return updated;
    }

    localResets.set(normalizedEmail, updated);
    return updated;
};

export const deletePendingReset = async (email) => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return;

    if (redis) {
        await redis.del(getKey(normalizedEmail));
        return;
    }

    localResets.delete(normalizedEmail);
};