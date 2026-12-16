import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { proxy } from '@/proxy';

describe('Next.js 16 proxy route protection', () => {
  it('redirects unauthenticated requests to protected routes toward /login with safe next param', async () => {
    for (const path of [
      '/employee',
      '/reviewer',
      '/admin',
      '/management',
      '/dashboard',
      '/home',
      '/command-center',
    ]) {
      const request = new NextRequest(`http://localhost:3000${path}`);
      const response = await proxy(request);

      expect(response.status).toBe(307);
      const location = response.headers.get('location');
      expect(location).toContain('/login');
      expect(location).toContain(`next=${encodeURIComponent(path)}`);
    }
  });

  it('allows public routes (/login and /api/health) without redirect', async () => {
    for (const path of ['/login', '/api/health']) {
      const request = new NextRequest(`http://localhost:3000${path}`);
      const response = await proxy(request);

      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();
    }
  });
});
