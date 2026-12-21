import { z } from 'zod';

export const createPolicySchema = z
  .object({
    scopeType: z.enum(['tenant', 'route', 'apiKey']),
    scopeId: z.string().min(1).nullable().optional(),
    algorithm: z.enum(['token-bucket', 'fixed-window', 'sliding-window', 'leaky-bucket']),
    limit: z.number().int().min(1),
    windowMs: z.number().int().min(100),
    capacity: z.number().int().min(1).optional(),
    burst: z.number().int().min(1).optional(),
  })
  .refine((value) => value.scopeType === 'tenant' || Boolean(value.scopeId), {
    message: 'scopeId is required for route and apiKey policies',
  });

export const updatePolicySchema = z.object({
  algorithm: z
    .enum(['token-bucket', 'fixed-window', 'sliding-window', 'leaky-bucket'])
    .optional(),
  limit: z.number().int().min(1).optional(),
  windowMs: z.number().int().min(100).optional(),
  capacity: z.number().int().min(1).nullable().optional(),
  burst: z.number().int().min(1).nullable().optional(),
  status: z.enum(['active', 'disabled']).optional(),
});
