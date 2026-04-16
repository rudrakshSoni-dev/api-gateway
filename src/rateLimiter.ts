import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
// 1. Fix: Use default import for Redis in ESM environments
import {Redis} from 'ioredis';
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
  // 2. Fix: Sometimes ESM requires 'new Redis.default' or just 'new Redis' 
  // depending on tsconfig. 'new Redis' is usually correct if esModuleInterop is true.
  const redis = new Redis({
    host: config.redis.host,
    port: config.redis.port,
  });

  // 3. Fix: Explicitly type 'err' to avoid 'any' error
redis.on('error', (err: Error) => {
  // Pass the error object FIRST, then the message
  fastify.log.error(err, 'Redis Client Error');
});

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
        return 1
      else
        return 0
      end
    `,
  });

  fastify.addHook('onRequest', async (request, reply) => {
    const ip = request.ip;
    if (!ip) {
      fastify.log.warn('Could not determine IP for rate limiting');
      return; // In Fastify hooks, just return to continue
    }

    const key = `ratelimit:${ip}`;
    const now = Date.now();

    try {
      const isRateLimited = await (redis as any).slidingWindow(key, now, options.windowMs, options.limit);

      if (isRateLimited) {
        request.isRateLimited = true;
        // 4. Fix: reply.send() stops the chain; returning nothing continues it.
        return reply.status(429).send({ 
            message: 'Too Many Requests', 
            retryAfter: options.windowMs / 1000 
        });
      }
      
      // 5. Fix: REMOVE reply.continue(). In async hooks, simply 
      // returning (or finishing the function) triggers the next step.
    } catch (err) {
      fastify.log.warn({ err }, 'Rate limiting experienced an error, failing open.');
      return; // Fail open: just return to let the request proceed.
    }
  });

  fastify.addHook('onClose', async () => {
    await redis.quit();
  });
};

export default fp(rateLimiterPlugin, { name: 'rateLimiter' });