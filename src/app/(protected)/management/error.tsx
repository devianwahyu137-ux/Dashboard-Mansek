'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function ManagementError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Data Laporan Manajemen tidak dapat dimuat" reset={reset} />;
}
