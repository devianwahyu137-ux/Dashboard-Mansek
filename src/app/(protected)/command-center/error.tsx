'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function CommandCenterError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Modul Command Center tidak dapat dimuat" reset={reset} />;
}
