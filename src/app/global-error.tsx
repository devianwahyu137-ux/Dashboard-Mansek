'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen flex items-center justify-center bg-[#0C192B] text-[#DCE5EF] p-6 font-sans">
        <div className="max-w-md w-full rounded-lg border border-[#233F5F] bg-[#14283E] p-6 space-y-4">
          <h1 className="text-lg font-semibold text-[#E7BD73]">
            AREA 3 — Gangguan Layanan Sementara
          </h1>
          <p className="text-sm text-[#DCE5EF]/80">
            Aplikasi mengalami kegagalan pemuatan kritis. Silakan coba muat ulang.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-[#E7BD73] px-4 py-2 text-sm font-medium text-[#0C192B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#14283E]"
          >
            Coba Lagi
          </button>
        </div>
      </body>
    </html>
  );
}
