const { createClient } = require("redis");

const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";
const maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 20);
const windowSeconds = Number(process.env.RATE_LIMIT_WINDOW_SECONDS || 60);

const redisClient = createClient({
  url: redisUrl,
});

let isConnected = false;

redisClient.on("error", (err) => {
  console.error("Redis client error:", err.message);
});

const connectRedis = async () => {
  if (isConnected) {
    return;
  }

  try {
    await redisClient.connect();
    isConnected = true;
  } catch (error) {
    const wrappedError = new Error("Redis is unavailable");
    wrappedError.code = "REDIS_UNAVAILABLE";
    wrappedError.cause = error;
    throw wrappedError;
  }
};

const checkAndConsumeRateLimit = async (identifier) => {
  try {
    await connectRedis();

    const key = `rate-limit:results-submit:${identifier}`;
    const current = await redisClient.incr(key);

    if (current === 1) {
      await redisClient.expire(key, windowSeconds);
    }

    const retryAfter = await redisClient.ttl(key);

    return {
      allowed: current <= maxRequests,
      current,
      limit: maxRequests,
      retryAfter: retryAfter > 0 ? retryAfter : windowSeconds,
    };
  } catch (error) {
    if (error.code === "REDIS_UNAVAILABLE") {
      throw error;
    }

    const wrappedError = new Error("Redis rate-limit operation failed");
    wrappedError.code = "REDIS_RATE_LIMIT_FAILED";
    wrappedError.cause = error;
    throw wrappedError;
  }
};

const pingRateLimitStore = async () => {
  await connectRedis();
  return redisClient.ping();
};

module.exports = {
  checkAndConsumeRateLimit,
  pingRateLimitStore,
};
