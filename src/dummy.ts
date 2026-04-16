import Fastify from 'fastify';

import { config } from './config.js';

const dummyServer = Fastify({ logger: true });
const PORT = config.dummyPort;

dummyServer.get('/', async (request, reply) => {
  return { message: 'Hello from Dummy Service!', timestamp: new Date().toISOString() };
});

const startDummy = async () => {
  try {
    await dummyServer.listen({ port: PORT });
    console.log(`Dummy service listening on http://localhost:${PORT}`);
  } catch (err) {
    dummyServer.log.error(err);
    process.exit(1);
  }
};

startDummy();
