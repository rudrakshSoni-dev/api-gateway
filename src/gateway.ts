import Fastify from 'fastify';
import httpProxy from '@fastify/http-proxy';
import rateLimiter from './rateLimiter.js'; // Note the .js for ES Modules
import { config } from './config.js';
import dotenv from 'dotenv';

dotenv.config();

const gateway = Fastify({ logger: true });

const PORT = config.port;
const UPSTREAM_URL = config.upstream;

// Register rate limiter
gateway.register(rateLimiter, {
  limit: config.rateLimit.limit,
  windowMs: config.rateLimit.windowMs,
});

// Register proxy
gateway.register(httpProxy, {
  upstream: UPSTREAM_URL,
  prefix: '/',
  replyOptions: {
    // Only proxy if not rate-limited
    rewriteRequestHeaders: (request, headers) => {
      if ((request as any).isRateLimited) {
        return {}; // Return empty headers to prevent proxying
      }
      return headers; // Otherwise, return original headers
    },
    onResponse: (request, reply, response) => {
      if (!(request as any).isRateLimited) {
        reply.send(response);
      }
    },
  },
  // We need to handle the rate-limited response *before* proxying
  // so this hook is not strictly necessary for the current logic,
  // but good to keep in mind for future more complex scenarios.
});

gateway.addHook('onRequest', async (request, reply) => {
  if ((request as any).isRateLimited) {
    // The rateLimiter hook already sent a 429 response,
    // so we just need to stop further processing.
    reply.hijack(); // Prevent further Fastify processing
  }
});

const startGateway = async () => {
  try {
    await gateway.listen({ port: PORT });
    console.log(`API Gateway listening on http://localhost:${PORT}`);
    console.log(`Proxying requests to ${UPSTREAM_URL}`);
  } catch (err) {
    gateway.log.error(err);
    process.exit(1);
  }
};

startGateway();
