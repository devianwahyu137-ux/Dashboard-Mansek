export default function EmployeeLoading() {
  return (
    <div className="space-y-5" aria-label="Memuat workspace employee" aria-busy="true">
      <div className="h-20 animate-pulse rounded-md bg-muted" />
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-lg border border-border bg-muted"
          />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="h-64 animate-pulse rounded-lg border border-border bg-muted" />
        <div className="h-64 animate-pulse rounded-lg border border-border bg-muted" />
      </div>
    </div>
  );
}
