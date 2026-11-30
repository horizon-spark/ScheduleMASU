const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const { getRedis } = require("../redis");
const config = require("../config");
const logger = require("../logger");

async function buildStore(prefix) {
  const redis = await getRedis();
  if (!redis) return undefined;
  return new RedisStore({
    sendCommand: (...args) => redis.sendCommand(args),
    prefix,
  });
}

async function createLimiters() {
  const loginStore = await buildStore("rl:login:");
  const apiStore = await buildStore("rl:api:");
  const freshStore = await buildStore("rl:fresh:");

  if (!loginStore) {
    logger.warn(
      config.redis.url
        ? "[rate-limit] Redis unavailable: MemoryStore used, counts are per-process"
        : "[rate-limit] MemoryStore used: counts are per-process. " +
            "Set REDIS_URL for cluster-wide limits."
    );
  }

  const loginLimiter = rateLimit({
    store: loginStore,
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    passOnStoreError: true,
    message: {
      success: false,
      code: "RATE_LIMITED",
      message: "Too many login attempts",
    },
    keyGenerator: (req) => {
      const username = String(req.body?.username || "").toLowerCase();
      const ip = req.ip || req.socket.remoteAddress || "unknown";
      return `${ip}:${username}`;
    },
  });

  const apiLimiter = rateLimit({
    store: apiStore,
    windowMs: 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    message: {
      success: false,
      code: "RATE_LIMITED",
      message: "Too many requests",
    },
    keyGenerator: (req) => req.ip,
  });

  // Ручное обновление (`?fresh=1`) всегда идёт в upstream, минуя кеш.
  // Ограничиваем его отдельно по пользователю, чтобы один клиент не мог
  // бесконечно нагружать внешний API.
  const freshLimiter = rateLimit({
    store: freshStore,
    windowMs: 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    message: {
      success: false,
      code: "RATE_LIMITED",
      message: "Too many refresh requests",
    },
    keyGenerator: (req) => req.user?.username || req.user?.sub || req.ip,
  });

  return { loginLimiter, apiLimiter, freshLimiter };
}

module.exports = { createLimiters };