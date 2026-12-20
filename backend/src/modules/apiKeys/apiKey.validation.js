import { z } from 'zod';

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
  expiresAt: z.string().datetime().optional(),
});
