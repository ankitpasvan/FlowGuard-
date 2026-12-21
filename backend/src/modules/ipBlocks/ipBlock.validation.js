import net from 'node:net';
import { z } from 'zod';

export const createIpBlockSchema = z.object({
  ip: z.string().refine((value) => net.isIP(value) !== 0, 'Invalid IP address'),
  reason: z.string().max(300).optional(),
  // null / omitted = permanent block
  durationMinutes: z.number().int().min(1).max(525600).optional(),
});
