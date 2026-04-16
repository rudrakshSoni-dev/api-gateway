import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import Redis from 'ioredis';
import { config } from './config.js';

declare module 'fastify' {
  interface FastifyRequest {
    isRateLimited?: boolean;
  }
}

interface RateLimiterOptions {
  limit: number;
  windowMs: number;
}

const rateLimiterPlugin: FastifyPluginAsync<RateLimiterOptions> = async (fastify, options) => {
  const redis = new Redis({
    host: config.redis.host,
    port: config.redis.port,
  });

  redis.on('error', (err) => {
    fastify.log.error('Redis Client Error', err);
  });

  // Define the Lua script for Sliding Window Counter
  redis.defineCommand('slidingWindow', {
    numberOfKeys: 1,
    lua: `
      local key = KEYS[1]
      local now = tonumber(ARGV[1])
      local windowMs = tonumber(ARGV[2])
      local limit = tonumber(ARGV[3])
      local trimTime = now - windowMs

      redis.call('ZREMRANGEBYSCORE', key, 0, trimTime)
      redis.call('ZADD', key, now, now)
      redis.call('EXPIRE', key, math.ceil(windowMs / 1000) + 1)

      local count = redis.call('ZCARD', key)

      if count > limit then
        return 1 -- Rate limited
      else
        return 0 -- Not rate limited
      end
    `,
  });

  fastify.addHook('onRequest', async (request, reply) => {
    const ip = request.ip; // Or use a more robust identifier like a user ID
    if (!ip) {
      fastify.log.warn('Could not determine IP for rate limiting');
      return;
    }

    const key = `ratelimit:${ip}`;
    const now = Date.now();

    try {
      const isRateLimited = await (redis as any).slidingWindow(key, now, options.windowMs, options.limit);

      if (isRateLimited) {
        request.isRateLimited = true;
        reply.status(429).send({ message: 'Too Many Requests', retryAfter: options.windowMs / 1000 });
      } else {
        reply.continue(); // Explicitly continue if not rate-limited
      }
    } catch (err) {
      fastify.log.warn('Rate limiting experienced an error, failing open.', err);
      // If Redis errors out, fail open and allow the request to proceed.
      reply.continue();
    }
  });

  fastify.addHook('onClose', async () => {
    await redis.quit();
  });
};

export default fp(rateLimiterPlugin, { name: 'rateLimiter' });
