import { performance } from 'node:perf_hooks';
import { createLimiter } from './policyEngine.js';

const ITERATIONS = Number(process.env.BENCH_ITERATIONS || 200000);

const policies = [
  { algorithm: 'token-bucket', limit: 1000000, windowMs: 60000 },
  { algorithm: 'fixed-window', limit: 1000000, windowMs: 60000 },
  { algorithm: 'sliding-window', limit: 1000000, windowMs: 60000 },
  { algorithm: 'leaky-bucket', limit: 1000000, windowMs: 60000 },
];

console.log(`Rate-limit benchmark: ${ITERATIONS} consume() calls per algorithm, same key`);
console.log('Algorithm        Allowed    Time (ms)    Ops/sec');
console.log('---------------  ---------  -----------  -----------');

for (const policy of policies) {
  const limiter = createLimiter(policy);
  let allowed = 0;

  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (limiter.consume('bench-key').allowed) allowed += 1;
  }
  const elapsedMs = performance.now() - start;
  const opsPerSecond = Math.round(ITERATIONS / (elapsedMs / 1000));

  console.log(
    `${policy.algorithm.padEnd(15)}  ${String(allowed).padStart(9)}  ` +
      `${elapsedMs.toFixed(2).padStart(11)}  ${opsPerSecond.toLocaleString('en-IN').padStart(11)}`,
  );
}

console.log('');
console.log('Note: in-memory single-process numbers. Phase 5 measures Redis Lua path.');
