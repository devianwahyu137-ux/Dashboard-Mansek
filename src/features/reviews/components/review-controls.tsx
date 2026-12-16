'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useRef, useState } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Label, Textarea } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import { useToast } from '@/components/ui/toast';
import { processReviewAction, type ReviewActionState } from '@/features/reviews/actions';

type Decision = 'approved' | 'revision_requested' | 'rejected';

const NOTE_PRESETS: Array<{ label: string; text: string }> = [
  {
    label: 'Terverifikasi',
    text: 'Pencapaian dan referensi bukti telah diverifikasi serta memenuhi kriteria aktif.',
  },
  {
    label: 'Lengkapi Referensi',
    text: 'Mohon lengkapi nomor referensi atau detail tanggal kegiatan sebelum disetujui.',
  },
  {
    label: 'Tidak Memenuhi Syarat',
    text: 'Pengajuan belum memenuhi kriteria atau bukti aktivitas yang ditetapkan.',
  },
];

export function ReviewControls({
  submissionId,
  initialIdempotencyKey,
  nextHref,
}: {
  submissionId: string;
  initialIdempotencyKey: string;
  nextHref?: string | null;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [state, action, pending] = useActionState<ReviewActionState, FormData>(
    async (prev, formData) => {
      try {
        const res = await processReviewAction(prev, formData);
        if (res.ok && res.message) {
          const marker = `${res.submissionId ?? submissionId}:${res.message}`;
          if (notifiedKeyRef.current !== marker) {
            notifiedKeyRef.current = marker;
            pushToast({
              title: 'Keputusan Tersimpan',
              description: res.message,
              tone: 'success',
            });
          }
          if (nextHref) {
            router.push(nextHref);
          }
          router.refresh();
        } else if (!res.ok) {
          queueMicrotask(() => notesInputRef.current?.focus());
        }
        return res;
      } finally {
        setPendingDecision(null);
      }
    },
    { ok: true },
  );
  const [notes, setNotes] = useState('');
  const [clientError, setClientError] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<Decision | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const decisionInputRef = useRef<HTMLInputElement>(null);
  const notesInputRef = useRef<HTMLTextAreaElement>(null);
  const notifiedKeyRef = useRef<string | null>(null);

  function requestDecision(decision: Decision) {
    if (notes.trim().length < 3) {
      setClientError('Catatan peninjau wajib diisi minimal 3 karakter sebelum memutuskan.');
      notesInputRef.current?.focus();
      return;
    }
    setClientError(null);
    setPendingDecision(decision);
  }

  function confirmDecision() {
    if (!pendingDecision || !decisionInputRef.current) return;
    decisionInputRef.current.value = pendingDecision;
    formRef.current?.requestSubmit();
  }

  const dialogCopy: Record<
    Decision,
    { title: string; description: string; cta: string; destructive: boolean }
  > = {
    approved: {
      title: 'Setujui pengajuan pencapaian?',
      description:
        'Poin resmi akan dihitung otomatis di server dan dicatat secara permanen ke catatan poin peserta.',
      cta: 'Ya, Setujui & Catat Poin',
      destructive: false,
    },
    revision_requested: {
      title: 'Kembalikan untuk revisi?',
      description:
        'Peserta akan menerima notifikasi beserta catatan Anda untuk memperbaiki dan mengirim ulang klaim ini.',
      cta: 'Kirim Permintaan Revisi',
      destructive: false,
    },
    rejected: {
      title: 'Tolak pengajuan pencapaian?',
      description:
        'Pengajuan yang ditolak tidak menghasilkan poin dan tidak dapat diajukan ulang pada entri yang sama.',
      cta: 'Ya, Tolak Pengajuan',
      destructive: true,
    },
  };

  return (
    <div className="space-y-4">
      <form ref={formRef} action={action} className="space-y-4">
        <input type="hidden" name="submissionId" value={submissionId} />
        <input type="hidden" name="idempotencyKey" value={initialIdempotencyKey} />
        <input ref={decisionInputRef} type="hidden" name="decision" value="approved" />

        {clientError ? <StateBanner tone="error" description={clientError} /> : null}
        {state.error ? <StateBanner tone="error" description={state.error} /> : null}
        {state.ok && state.message ? (
          <StateBanner
            tone="success"
            title="Keputusan Tersimpan"
            description={state.message}
            action={
              nextHref ? (
                <Link href={nextHref} className={buttonVariants({ size: 'sm' })}>
                  <span>Lanjut ke Antrean Berikutnya</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : undefined
            }
          />
        ) : null}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor={`notes-${submissionId}`}>Catatan Keputusan Peninjau</Label>
            <span className="text-[11px] text-muted-foreground">Minimal 3 karakter</span>
          </div>

          <div className="flex flex-wrap gap-1.5" aria-label="Templat catatan cepat">
            {NOTE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setNotes(preset.text);
                  setClientError(null);
                }}
                className="inline-flex min-h-9 items-center rounded-md border border-border bg-elevated px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
              >
                + {preset.label}
              </button>
            ))}
          </div>

          <Textarea
            ref={notesInputRef}
            id={`notes-${submissionId}`}
            name="notes"
            rows={3}
            minLength={3}
            maxLength={3000}
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              if (clientError && event.target.value.trim().length >= 3) {
                setClientError(null);
              }
            }}
            aria-invalid={Boolean(clientError || state.error)}
            aria-describedby={
              clientError || state.error ? `notes-error-${submissionId}` : undefined
            }
            required
            placeholder="Tuliskan alasan verifikasi, poin yang perlu diperbaiki, atau dasar penolakan."
          />
          {clientError || state.error ? (
            <p id={`notes-error-${submissionId}`} className="text-xs text-destructive" role="alert">
              {clientError ?? state.error}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={pending}
            onClick={() => requestDecision('approved')}
            className="min-h-11 flex-1 bg-brand-success text-white hover:bg-brand-success/90"
          >
            Setujui
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => requestDecision('revision_requested')}
            className="min-h-11 flex-1 border-brand-gold/50 bg-accent text-accent-foreground hover:bg-accent/80"
          >
            Minta Revisi
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => requestDecision('rejected')}
            className="min-h-11 flex-1"
          >
            Tolak
          </Button>
        </div>
      </form>

      {pendingDecision ? (
        <ConfirmDialog
          open
          title={dialogCopy[pendingDecision].title}
          description={dialogCopy[pendingDecision].description}
          confirmLabel={dialogCopy[pendingDecision].cta}
          destructive={dialogCopy[pendingDecision].destructive}
          pending={pending}
          onCancel={() => {
            if (!pending) setPendingDecision(null);
          }}
          onConfirm={confirmDecision}
        />
      ) : null}
    </div>
  );
}
