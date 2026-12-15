import { z } from 'zod';

export const auditEventSchema = z.object({
  action: z.string().min(2).max(120),
  entityType: z.string().min(2).max(80),
  entityId: z.string().uuid().nullable().default(null),
  regionId: z.string().uuid().nullable().default(null),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export type AuditEventInput = z.infer<typeof auditEventSchema>;
