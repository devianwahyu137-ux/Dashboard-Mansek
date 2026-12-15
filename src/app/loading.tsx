export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-border border-t-brand-gold" />
        <p className="text-sm text-muted-foreground">
          Memuat AREA 3 — Performance &amp; Rewards Hub...
        </p>
      </div>
    </div>
  );
}
