'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function UnifiedHomeError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Beranda Terpadu belum dapat dimuat" reset={reset} />;
}
