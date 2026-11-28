import redis from "../config/redis.js";

const localSignups = new Map();
const SIGNUP_PREFIX = "easybuy:signup:";

const getKey = (email) => `${SIGNUP_PREFIX}${email.trim().toLowerCase()}`;

const clearLocalTimer = (email) => {
    const existing = localSignups.get(email);
    if (existing?.timer) {
        clearTimeout(existing.timer);
    }
};

const setPendingSignup = async (email, data, ttlMs = 10 * 60 * 1000) => {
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

    clearLocalTimer(normalizedEmail);

    const timer = setTimeout(() => {
        localSignups.delete(normalizedEmail);
    }, ttlMs);

    if (typeof timer.unref === "function") {
        timer.unref();
    }

    localSignups.set(normalizedEmail, {
        ...payload,
        timer
    });
};

const getPendingSignup = async (email) => {
    const normalizedEmail = email?.trim().toLowerCase();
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
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) return 0;

    const record = await getPendingSignup(normalizedEmail);
    if (!record) return 0;

    record.attempts = (record.attempts || 0) + 1;

    if (redis) {
        const remainingSeconds = record.expiresAt
            ? Math.max(1, Math.ceil((record.expiresAt - Date.now()) / 1000))
            : 600;
        await redis.set(getKey(normalizedEmail), record, { ex: remainingSeconds });
        return record.attempts;
    }

    localSignups.set(normalizedEmail, {
        ...record,
        timer: localSignups.get(normalizedEmail)?.timer
    });

    return record.attempts;
};

const deletePendingSignup = async (email) => {
    const normalizedEmail = email?.trim().toLowerCase();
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