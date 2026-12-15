import { z } from 'zod';

export const leaderboardScopeSchema = z.enum(['master_overall', 'regional', 'category']);
export type LeaderboardScope = z.infer<typeof leaderboardScopeSchema>;

export interface LeaderboardEntrySummary {
  userId: string;
  fullName: string;
  regionName: string;
  totalPoints: number;
  approvedSubmissionCount: number;
  rankPosition: number;
}
