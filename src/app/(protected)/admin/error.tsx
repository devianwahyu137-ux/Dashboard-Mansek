'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Data Control Center tidak dapat dimuat" reset={reset} />;
}
