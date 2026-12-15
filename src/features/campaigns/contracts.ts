import { z } from 'zod';

export const campaignStatusSchema = z.enum(['draft', 'active', 'paused', 'closed', 'archived']);
export type CampaignStatus = z.infer<typeof campaignStatusSchema>;

export const categoryContractSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(2),
  name: z.string().min(2),
  isSubmittable: z.boolean(),
  isActive: z.boolean(),
});

export type CategoryContract = z.infer<typeof categoryContractSchema>;

/** Master Leaderboard is an aggregate ranking view and MUST NEVER accept direct submissions. */
export function isCategorySubmittable(
  category: Pick<CategoryContract, 'code' | 'isSubmittable' | 'isActive'>,
): boolean {
  if (!category.isActive || !category.isSubmittable) return false;
  return category.code.toUpperCase() !== 'MASTER_LEADERBOARD';
}
