import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';

const { app, log } = createServiceApp('control-plane');

finalizeServiceApp(app);

export { app, log };
