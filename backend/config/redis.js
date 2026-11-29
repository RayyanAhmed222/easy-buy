import { Redis } from "@upstash/redis";

const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

if ((redisUrl && !redisToken) || (!redisUrl && redisToken)) {
    console.warn(
        "Upstash Redis config incomplete: both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required. Falling back to in-memory store."
    );
}

const redis =
    redisUrl && redisToken
        ? new Redis({
              url: redisUrl,
              token: redisToken
          })
        : null;

export default redis;