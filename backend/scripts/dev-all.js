/**
 * Ek command se poora backend: control-plane, gateway, sample-backend, worker.
 * Har service alag process hai (architecture waisa hi hai), ye script bas
 * chaaron ko saath start karke logs ek terminal me dikhati hai.
 */
import { spawn } from 'node:child_process';

const services = [
  { name: 'control', script: 'src/control-plane/server.js' },
  { name: 'sample ', script: 'src/sample-backend/server.js' },
  { name: 'gateway', script: 'src/gateway/server.js' },
  { name: 'worker ', script: 'src/analytics-worker/index.js' },
];

const children = services.map(({ name, script }) => {
  const child = spawn('node', [script], { stdio: ['ignore', 'pipe', 'pipe'] });
  const prefix = (chunk) =>
    chunk
      .toString()
      .split('\n')
      .filter(Boolean)
      .forEach((line) => console.log(`[${name}] ${line}`));
  child.stdout.on('data', prefix);
  child.stderr.on('data', prefix);
  child.on('exit', (code) => console.log(`[${name}] exited with code ${code}`));
  return child;
});

function shutdown() {
  children.forEach((child) => child.kill());
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
