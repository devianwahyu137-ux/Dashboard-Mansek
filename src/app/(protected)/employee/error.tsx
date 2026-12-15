'use client';

export default function EmployeeError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="rounded-md border border-destructive/30 bg-destructive/10 p-5" role="alert">
      <h1 className="text-base font-semibold">Workspace employee tidak dapat dimuat</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {error.message || 'Terjadi kendala saat mengambil data.'}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 min-h-11 rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
      >
        Coba Lagi
      </button>
    </div>
  );
}
