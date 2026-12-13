import "dotenv/config";
import IORedis from "ioredis";

export function createRedisConnection() {
    const options = {
        // BullMQ strictly requires maxRetriesPerRequest to be null for blocking commands
        maxRetriesPerRequest: null,
        enableReadyCheck: false
    };

    if (process.env.REDIS_URL && process.env.REDIS_URL.trim()) {
        return new IORedis(process.env.REDIS_URL.trim(), options);
    }

    return new IORedis({
        host: process.env.REDIS_HOST || "127.0.0.1",
        port: Number(process.env.REDIS_PORT || 6379),
        ...options
    });
}