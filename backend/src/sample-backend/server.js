import { env } from '../config/env.js';
import { app, log } from './app.js';

const port = Number(process.env.PORT) || env.SAMPLE_BACKEND_PORT;

const server = app.listen(port, () => {
  log.info({ port }, 'sample-backend listening');
});

function shutdown(signal) {
  log.info({ signal }, 'Shutting down');
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
