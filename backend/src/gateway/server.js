import { env } from '../config/env.js';
import { app, log, snapshotStore } from './app.js';

await snapshotStore.refresh();

const refreshTimer = setInterval(() => {
  snapshotStore.refresh();
}, env.GATEWAY_SNAPSHOT_REFRESH_MS);
refreshTimer.unref();

const port = env.GATEWAY_PORT;

const server = app.listen(port, () => {
  log.info({ port, routeCount: snapshotStore.routes.length }, 'gateway listening');
});

function shutdown(signal) {
  log.info({ signal }, 'Shutting down');
  clearInterval(refreshTimer);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
