'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function ProfileError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Halaman profil tidak dapat dimuat" reset={reset} />;
}
