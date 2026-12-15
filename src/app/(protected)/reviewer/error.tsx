'use client';

import { RouteErrorBanner } from '@/components/ui/route-error-banner';

export default function ReviewerError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorBanner title="Data Reviewer tidak dapat dimuat" reset={reset} />;
}
