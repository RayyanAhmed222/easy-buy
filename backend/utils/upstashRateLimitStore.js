import redis from "../config/redis.js";

export function createUpstashStore({ prefix, windowMs }) {
    if (!redis) {
        return undefined; // Fallback to express-rate-limit default memory store
    }

    const keyFor = (key) => `${prefix}${key}`;

    return {
        async increment(key) {
            const fullKey = keyFor(key);
            const totalHits = await redis.incr(fullKey);

            let ttl = await redis.pttl(fullKey);
            if (totalHits === 1 || ttl < 0) {
                await redis.pexpire(fullKey, windowMs);
                ttl = windowMs;
            }

            const resetTime = new Date(Date.now() + Math.max(ttl, 0));
            return { totalHits, resetTime };
        },

        async decrement(key) {
            const fullKey = keyFor(key);
            const current = await redis.get(fullKey);
            if (current !== null && current !== undefined) {
                const next = Math.max(Number(current) - 1, 0);
                if (next === 0) {
                    await redis.del(fullKey);
                } else {
                    await redis.set(fullKey, next, { px: windowMs });
                }
            }
        },

        async resetKey(key) {
            await redis.del(keyFor(key));
        }
    };
}