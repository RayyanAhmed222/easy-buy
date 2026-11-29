import redis from "../config/redis.js";

export function createUpstashStore({ prefix, windowMs }) {
    if (!redis) {
        return undefined;
    }

    const cleanPrefix = String(prefix || "rl:").trim();
    const safeWindowMs = Math.max(1000, Number(windowMs) || 60000);
    const keyFor = (key) => `${cleanPrefix}${key}`;

    return {
        async increment(key) {
            const fullKey = keyFor(key);
            const totalHits = await redis.incr(fullKey);

            let ttl = await redis.pttl(fullKey);
            if (totalHits === 1 || typeof ttl !== "number" || ttl < 0) {
                await redis.pexpire(fullKey, safeWindowMs);
                ttl = safeWindowMs;
            }

            const resetTime = new Date(Date.now() + Math.max(ttl, 0));
            return { totalHits, resetTime };
        },

        async decrement(key) {
            const fullKey = keyFor(key);
            const next = await redis.decr(fullKey);
            if (typeof next === "number" && next <= 0) {
                await redis.del(fullKey);
            }
        },

        async resetKey(key) {
            await redis.del(keyFor(key));
        }
    };
}