import { env } from '../config/env.js';
import { app, log, snapshotStore } from './app.js';

await snapshotStore.refresh();

const refreshTimer = setInterval(() => {
  snapshotStore.refresh();
}, env.GATEWAY_SNAPSHOT_REFRESH_MS);
refreshTimer.unref();

const port = Number(process.env.PORT) || env.GATEWAY_PORT;

const server = app.listen(port, () => {
  log.info({ port, routeCount: snapshotStore.routes.length }, 'gateway listening');
});

function shutdown(signal) {
  log.info({ signal }, 'Shutting down gracefully');
  clearInterval(refreshTimer);
  server.close(() => {
    log.info('Gateway closed, all connections drained');
    process.exit(0);
  });
  // Agar connections 10 second me drain na hon to force exit.
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
