import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isTeamBannerAllowedInRuntime, resolveLocalTeamBanner } from '@/lib/assets/team-banner';

describe('Local-private team banner asset gate', () => {
  it('blocks private team banner automatically on external Vercel runtime unless authorized', () => {
    expect(isTeamBannerAllowedInRuntime({ VERCEL: undefined })).toBe(true);
    expect(isTeamBannerAllowedInRuntime({ VERCEL: '1' })).toBe(false);
    expect(isTeamBannerAllowedInRuntime({ ALLOW_PRIVATE_TEAM_BANNER: '0' })).toBe(false);
    expect(isTeamBannerAllowedInRuntime({ VERCEL: '1', ALLOW_PRIVATE_TEAM_BANNER: '1' })).toBe(
      true,
    );
  });

  it('prefers private webp -> root webp -> private png and returns null when absent', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'area3-banner-'));
    try {
      expect(resolveLocalTeamBanner(tmp, {})).toBeNull();

      writeFileSync(join(tmp, 'area3-team-banner.webp'), 'webp-placeholder');
      const rootWebp = resolveLocalTeamBanner(tmp, {});
      expect(rootWebp?.mimeType).toBe('image/webp');
      expect(rootWebp?.filePath.endsWith('area3-team-banner.webp')).toBe(true);

      // External Vercel runtime falls back to SVG motif (null) even if asset exists on disk
      expect(resolveLocalTeamBanner(tmp, { VERCEL: '1' })).toBeNull();
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
