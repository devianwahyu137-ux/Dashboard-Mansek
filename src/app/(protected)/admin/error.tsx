'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Data Administrasi Program tidak dapat dimuat" reset={reset} />;
}
