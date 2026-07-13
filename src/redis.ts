import IORedis from "ioredis";
import { config } from "./config.js";

// Shared connection used by BullMQ queues and for pub/sub
export const redisConnection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null, // required by BullMQ
});

// Separate client for pub/sub (a subscribed connection can't issue commands)
export const redisPub = new IORedis(config.redis.url);
export const redisSub = new IORedis(config.redis.url);

redisConnection.on("error", (err) => console.error("[Redis] connection error:", err));
