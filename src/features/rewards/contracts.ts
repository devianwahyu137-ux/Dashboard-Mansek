import { z } from 'zod';

export const rewardTypeSchema = z.enum([
  'tier_badge',
  'recognition',
  'merchandise_placeholder',
  'incentive_placeholder',
]);

export const rewardAwardStatusSchema = z.enum([
  'pending_fulfillment',
  'awarded',
  'fulfilled',
  'revoked',
]);

export type RewardType = z.infer<typeof rewardTypeSchema>;
export type RewardAwardStatus = z.infer<typeof rewardAwardStatusSchema>;
