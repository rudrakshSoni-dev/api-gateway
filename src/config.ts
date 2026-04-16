const DUMMY_PORT: number = parseInt(process.env.DUMMY_PORT || '9090', 10);

export const config: {
  port: number;
  dummyPort: number;
  redis: {
    host: string;
    port: number;
  };
  rateLimit: {
    windowMs: number;
    limit: number;
  };
  upstream: string;
} = {
  port: parseInt(process.env.PORT || '8080', 10),
  dummyPort: DUMMY_PORT,
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },
  rateLimit: {
    windowMs: 60000, // 1 minute
    limit: 100,      // requests per window
  },
  upstream: process.env.UPSTREAM_URL || `http://localhost:${DUMMY_PORT}`, // <-- Fixed here
};