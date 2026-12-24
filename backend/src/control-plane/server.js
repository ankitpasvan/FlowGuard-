import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { seedPlans } from '../modules/plans/plan.service.js';
import { app, log } from './app.js';

await connectDB();
await seedPlans();
log.info('Subscription plans ready');

const port = Number(process.env.PORT) || env.CONTROL_PLANE_PORT;

const server = app.listen(port, () => {
  log.info({ port }, 'control-plane listening');
});

function shutdown(signal) {
  log.info({ signal }, 'Shutting down');
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
