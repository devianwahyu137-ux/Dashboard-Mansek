import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

interface ResolvedTeamBanner {
  filePath: string;
  mimeType: 'image/webp' | 'image/png';
}

export function isTeamBannerAllowedInRuntime(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.ALLOW_PRIVATE_TEAM_BANNER === '0') return false;
  if (env.ALLOW_PRIVATE_TEAM_BANNER === '1') return true;
  // Keep team portraits strictly local unless explicitly authorized on hosted Vercel builds.
  return env.VERCEL !== '1';
}

export function resolveLocalTeamBanner(
  cwd: string = process.cwd(),
  env: Record<string, string | undefined> = process.env,
): ResolvedTeamBanner | null {
  if (!isTeamBannerAllowedInRuntime(env)) {
    return null;
  }

  const bases = [cwd, join(/*turbopackIgnore: true*/ cwd, '..', '..')];
  for (const base of bases) {
    const privateWebp = join(/*turbopackIgnore: true*/ base, 'private', 'area3-team-banner.webp');
    if (existsSync(/*turbopackIgnore: true*/ privateWebp)) {
      return { filePath: privateWebp, mimeType: 'image/webp' };
    }

    const rootWebp = join(/*turbopackIgnore: true*/ base, 'area3-team-banner.webp');
    if (existsSync(/*turbopackIgnore: true*/ rootWebp)) {
      return { filePath: rootWebp, mimeType: 'image/webp' };
    }

    const privatePng = join(/*turbopackIgnore: true*/ base, 'private', 'area3-team-banner.png');
    if (existsSync(/*turbopackIgnore: true*/ privatePng)) {
      return { filePath: privatePng, mimeType: 'image/png' };
    }
  }

  return null;
}

export function isLocalTeamBannerAvailable(): boolean {
  return resolveLocalTeamBanner() !== null;
}

export function readLocalTeamBannerBytes(): {
  buffer: Buffer;
  mimeType: 'image/webp' | 'image/png';
} | null {
  const resolved = resolveLocalTeamBanner();
  if (!resolved) return null;
  try {
    return {
      buffer: readFileSync(/*turbopackIgnore: true*/ resolved.filePath),
      mimeType: resolved.mimeType,
    };
  } catch {
    return null;
  }
}
