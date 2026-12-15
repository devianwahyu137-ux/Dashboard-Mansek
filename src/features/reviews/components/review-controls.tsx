'use client';

import { useActionState, useRef, useState } from 'react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { processReviewAction, type ReviewActionState } from '@/features/reviews/actions';

type Decision = 'approved' | 'revision_requested' | 'rejected';

export function ReviewControls({
  submissionId,
  initialIdempotencyKey,
}: {
  submissionId: string;
  initialIdempotencyKey: string;
}) {
  const [state, action, pending] = useActionState<ReviewActionState, FormData>(
    processReviewAction,
    { ok: true },
  );
  const [notes, setNotes] = useState('');
  const [pendingDecision, setPendingDecision] = useState<Decision | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const decisionInputRef = useRef<HTMLInputElement>(null);

  function requestDecision(decision: Decision) {
    if (notes.trim().length < 3) {
      formRef.current?.reportValidity();
      return;
    }
    setPendingDecision(decision);
  }

  function confirmDecision() {
    if (!pendingDecision || !decisionInputRef.current) return;
    decisionInputRef.current.value = pendingDecision;
    setPendingDecision(null);
    formRef.current?.requestSubmit();
  }

  const dialogCopy: Record<
    Decision,
    { title: string; description: string; cta: string; destructive: boolean }
  > = {
    approved: {
      title: 'Setujui pengajuan pencapaian?',
      description:
        'Poin resmi akan dihitung otomatis oleh database dan dicatat ke Point Ledger secara permanen (hanya dapat dikoreksi lewat reversal).',
      cta: 'Ya, Setujui & Catat Poin',
      destructive: false,
    },
    revision_requested: {
      title: 'Kembalikan untuk revisi?',
      description:
        'Employee akan menerima notifikasi beserta catatan Anda dan dapat memperbaiki pengajuan.',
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

        {state.error ? (
          <div
            className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            role="alert"
          >
            {state.error}
          </div>
        ) : null}
        {state.message ? (
          <div
            className="rounded-md border border-success/30 bg-success-surface px-3 py-2 text-sm text-success"
            role="status"
          >
            {state.message}
          </div>
        ) : null}

        <div className="space-y-2">
          <label htmlFor="notes" className="text-sm font-medium">
            Alasan / catatan review
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            minLength={3}
            maxLength={3000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            required
            placeholder="Minimal 3 karakter. Wajib diisi untuk persetujuan, revisi, atau penolakan."
            className="w-full rounded-md border border-input bg-card px-3 py-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => requestDecision('approved')}
            className="min-h-11 rounded-md bg-success px-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            Setujui
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => requestDecision('revision_requested')}
            className="min-h-11 rounded-md border border-brand-gold/40 bg-accent px-3 text-sm font-semibold text-accent-foreground hover:opacity-90 disabled:opacity-50"
          >
            Minta Revisi
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => requestDecision('rejected')}
            className="min-h-11 rounded-md border border-destructive/35 bg-destructive/10 px-3 text-sm font-semibold text-destructive hover:bg-destructive/15 disabled:opacity-50"
          >
            Tolak
          </button>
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
          onCancel={() => setPendingDecision(null)}
          onConfirm={confirmDecision}
        />
      ) : null}
    </div>
  );
}
