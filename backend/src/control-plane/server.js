import { env } from '../config/env.js';
import { app, log } from './app.js';

const port = env.CONTROL_PLANE_PORT;

const server = app.listen(port, () => {
  log.info({ port }, 'control-plane listening');
});

function shutdown(signal) {
  log.info({ signal }, 'Shutting down');
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
