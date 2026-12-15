import { z } from 'zod';

export const ledgerEntryTypeSchema = z.enum(['submission_award', 'admin_adjustment', 'reversal']);
export type LedgerEntryType = z.infer<typeof ledgerEntryTypeSchema>;

export const ledgerReversalSchema = z.object({
  reversesEntryId: z.string().uuid(),
  reason: z.string().trim().min(5, 'Alasan reversal minimal 5 karakter').max(500),
  idempotencyKey: z.string().min(8).max(120),
});

/** Computes exact compensating delta for an immutable point ledger reversal. */
export function computeReversalDelta(originalPointsDelta: number): number {
  if (!Number.isInteger(originalPointsDelta) || originalPointsDelta === 0) {
    throw new Error('Original ledger pointsDelta must be a non-zero integer.');
  }
  return -originalPointsDelta;
}

export function sumLedgerPoints(entries: ReadonlyArray<{ pointsDelta: number }>): number {
  return entries.reduce((total, entry) => total + entry.pointsDelta, 0);
}
