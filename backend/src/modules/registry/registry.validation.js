import { z } from 'zod';

const pathPrefixSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^\/[A-Za-z0-9\-._~!$&'()*+,;=:@%/]*$/, 'pathPrefix must start with /')
  .transform((value) => (value.length > 1 ? value.replace(/\/+$/, '') : value));

export const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  baseUrl: z.string().trim().url(),
  timeoutMs: z.number().int().min(100).max(120000).optional(),
});

export const updateServiceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  baseUrl: z.string().trim().url().optional(),
  timeoutMs: z.number().int().min(100).max(120000).optional(),
  status: z.enum(['active', 'disabled']).optional(),
});

export const createRouteSchema = z.object({
  serviceId: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  pathPrefix: pathPrefixSchema,
  methods: z
    .array(z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL']))
    .min(1)
    .optional(),
  stripPrefix: z.boolean().optional(),
});

export const updateRouteSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  pathPrefix: pathPrefixSchema.optional(),
  methods: z
    .array(z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL']))
    .min(1)
    .optional(),
  stripPrefix: z.boolean().optional(),
  status: z.enum(['active', 'disabled']).optional(),
});
