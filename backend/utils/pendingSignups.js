import redis from "../config/redis.js";

const localSignups = new Map();
const SIGNUP_PREFIX = "easybuy:signup:";

const normalizeEmail = (email) =>
    typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;

const getKey = (email) => `${SIGNUP_PREFIX}${email}`;

const clearLocalTimer = (email) => {
    const existing = localSignups.get(email);
    if (existing?.timer) {
        clearTimeout(existing.timer);
    }
};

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

const setPendingSignup = async (email, data, ttlMs = 10 * 60 * 1000) => {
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

    clearLocalTimer(normalizedEmail);

    const timer = setTimeout(() => {
        localSignups.delete(normalizedEmail);
    }, safeTtlMs);

    if (typeof timer.unref === "function") {
        timer.unref();
    }

    localSignups.set(normalizedEmail, {
        ...payload,
        timer
    });
};

const getPendingSignup = async (email) => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return null;

    if (redis) {
        const record = await redis.get(getKey(normalizedEmail));
        if (!record) return null;
        return typeof record === "string" ? JSON.parse(record) : record;
    }

    const record = localSignups.get(normalizedEmail);
    if (!record) return null;

    if (Date.now() > record.expiresAt) {
        await deletePendingSignup(normalizedEmail);
        return null;
    }

    return record;
};

const incrementPendingAttempts = async (email) => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return 0;

    const record = await getPendingSignup(normalizedEmail);
    if (!record) return 0;

    const nextAttempts = (Number(record.attempts) || 0) + 1;
    const updated = {
        ...record,
        attempts: nextAttempts
    };

    if (redis) {
        const key = getKey(normalizedEmail);
        const remainingSeconds = await getRemainingSeconds(key, updated.expiresAt);
        await redis.set(key, updated, { ex: remainingSeconds });
        return nextAttempts;
    }

    localSignups.set(normalizedEmail, {
        ...updated,
        timer: localSignups.get(normalizedEmail)?.timer
    });

    return nextAttempts;
};

const deletePendingSignup = async (email) => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return;

    if (redis) {
        await redis.del(getKey(normalizedEmail));
        return;
    }

    clearLocalTimer(normalizedEmail);
    localSignups.delete(normalizedEmail);
};

export {
    setPendingSignup,
    getPendingSignup,
    incrementPendingAttempts,
    deletePendingSignup
};