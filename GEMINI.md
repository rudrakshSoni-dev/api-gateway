# Project Context
You are an expert backend engineer specializing in distributed systems. 

## Goal
Build a distributed API gateway with global rate limiting capable of handling high-concurrency traffic across multiple nodes.

## Tech Stack
- **Runtime:** Node.js
- **Language:** TypeScript (Strict mode, ES Modules)
- **Web Framework:** Fastify
- **Proxy:** `@fastify/http-proxy`
- **Database/Cache:** Redis (using the `ioredis` package)

## Architecture & Implementation Rules
1. **Reverse Proxy:** The gateway must use Fastify to handle incoming traffic and accurately proxy it to downstream backend services.
2. **Global State:** Rate limiting MUST be backed by Redis. Do not use local, in-memory counters (e.g., `Map` or `Set`), as this must work across multiple gateway instances.
3. **Algorithm:** Implement a **Sliding Window Counter** algorithm. 
4. **Atomicity (Crucial):** The rate limiting logic must be evaluated atomically on the Redis server to prevent race conditions. You must write a custom Lua script for the sliding window and register it using `ioredis.defineCommand`.
5. **Rejection:** If the rate limit is exceeded, the gateway must intercept the request and return an HTTP `429 Too Many Requests` status code with a JSON payload explaining the limit.
6. **Code Quality:** Use clean, modular TypeScript. Separate the rate-limiting middleware/plugin from the core proxy logic.
