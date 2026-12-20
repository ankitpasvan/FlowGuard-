import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';

const { app, log } = createServiceApp('sample-backend');

const users = [
  { id: 1, name: 'Aarav Sharma', email: 'aarav@example.com' },
  { id: 2, name: 'Meera Singh', email: 'meera@example.com' },
];

const orders = [
  { id: 101, item: 'Keyboard', amountInr: 2499 },
  { id: 102, item: 'Mouse', amountInr: 1299 },
];

app.get('/users', (req, res) => {
  res.status(200).json({ success: true, data: { users } });
});

app.post('/users', (req, res) => {
  const user = {
    id: users.length + 1,
    name: req.body?.name || 'Unnamed User',
    email: req.body?.email || 'unknown@example.com',
  };
  users.push(user);
  res.status(201).json({ success: true, data: { user } });
});

app.get('/orders', (req, res) => {
  res.status(200).json({ success: true, data: { orders } });
});

app.all('/echo', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      method: req.method,
      path: req.path,
      query: req.query,
      body: req.body || null,
      tenantId: req.headers['x-tenant-id'] || null,
      requestId: req.headers['x-request-id'] || null,
      apiKeyLeaked: Boolean(req.headers['x-api-key']),
    },
  });
});

app.get('/slow', async (req, res) => {
  const delayMs = Math.min(Number(req.query.delay || 1000), 5000);
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  res.status(200).json({ success: true, data: { delayedMs: delayMs } });
});

finalizeServiceApp(app);

export { app, log };
