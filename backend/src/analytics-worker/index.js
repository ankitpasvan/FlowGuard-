import { createServiceLogger } from '../common/logger.js';

const log = createServiceLogger('analytics-worker');

export function startWorker() {
  log.info('Analytics worker Phase 1 skeleton started');
  log.info('Kafka consumer will be implemented in Phase 7');

  const heartbeat = setInterval(() => {
    log.debug('Analytics worker heartbeat');
  }, 30000);

  function shutdown(signal) {
    log.info({ signal }, 'Analytics worker shutting down');
    clearInterval(heartbeat);
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return heartbeat;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  startWorker();
}
