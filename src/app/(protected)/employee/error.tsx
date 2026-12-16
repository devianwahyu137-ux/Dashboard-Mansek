'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function EmployeeError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Data Beranda Peserta tidak dapat dimuat" reset={reset} />;
}
