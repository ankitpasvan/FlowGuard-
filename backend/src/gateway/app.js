import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';

const { app, log } = createServiceApp('gateway');

finalizeServiceApp(app);

export { app, log };
