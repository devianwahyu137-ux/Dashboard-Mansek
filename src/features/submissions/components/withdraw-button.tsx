'use client';

import { useActionState, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  withdrawSubmissionAction,
  type SubmissionActionState,
} from '@/features/submissions/actions';

export function WithdrawButton({ submissionId }: { submissionId: string }) {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<SubmissionActionState, FormData>(
    async (prev, formData) => {
      try {
        return await withdrawSubmissionAction(prev, formData);
      } finally {
        setOpen(false);
      }
    },
    { ok: true },
  );

  return (
    <div className="space-y-2">
      {state.error ? (
        <p className="text-xs text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <form ref={formRef} action={action}>
        <input type="hidden" name="submissionId" value={submissionId} />
        <Button
          type="button"
          variant="outline"
          className="min-h-11 border-destructive/40 text-destructive hover:bg-destructive/10"
          onClick={() => setOpen(true)}
          disabled={pending}
        >
          Batalkan Pengajuan
        </Button>
      </form>
      <ConfirmDialog
        open={open}
        title="Batalkan pengajuan ini?"
        description="Status pengajuan akan berubah menjadi Dibatalkan dan tidak dapat diajukan kembali. Anda tetap dapat membuat pengajuan baru."
        confirmLabel="Ya, Batalkan Pengajuan"
        destructive
        pending={pending}
        onCancel={() => {
          if (!pending) setOpen(false);
        }}
        onConfirm={() => {
          formRef.current?.requestSubmit();
        }}
      />
    </div>
  );
}
