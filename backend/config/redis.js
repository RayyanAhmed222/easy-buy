import { Redis } from "@upstash/redis";

const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

const redis =
    redisUrl && redisToken
        ? new Redis({
              url: redisUrl,
              token: redisToken
          })
        : null;

export default redis;