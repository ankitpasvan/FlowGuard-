import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';

const { app, log } = createServiceApp('sample-backend');

finalizeServiceApp(app);

export { app, log };
