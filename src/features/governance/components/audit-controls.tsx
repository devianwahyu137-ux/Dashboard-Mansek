'use client';

import { useActionState, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Label } from '@/components/ui/input';
import { adjustLedgerAction, type GovernanceActionState } from '@/features/governance/actions';

interface LedgerEntryOption {
  id: string;
  user_id: string;
  campaign_id: string;
  entry_type: string;
  points_delta: number;
  reason: string;
}

export function LedgerAdjustmentForm({
  profiles,
  campaigns,
  categories,
  reversibleEntries,
}: {
  profiles: Array<{ id: string; full_name: string; employee_code: string }>;
  campaigns: Array<{ id: string; title: string }>;
  categories: Array<{ id: string; name: string }>;
  reversibleEntries: LedgerEntryOption[];
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    adjustLedgerAction,
    { ok: true },
  );
  const [mode, setMode] = useState<'adjustment' | 'reversal'>('adjustment');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedReversalId, setSelectedReversalId] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const selectedEntry = reversibleEntries.find((e) => e.id === selectedReversalId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode('adjustment')}
          className={`min-h-10 rounded-md border px-3 text-xs font-medium ${
            mode === 'adjustment'
              ? 'border-brand-gold/50 bg-accent text-accent-foreground'
              : 'border-border bg-card hover:bg-muted'
          }`}
        >
          Penyesuaian Terkontrol (Adjustment)
        </button>
        <button
          type="button"
          onClick={() => setMode('reversal')}
          className={`min-h-10 rounded-md border px-3 text-xs font-medium ${
            mode === 'reversal'
              ? 'border-brand-gold/50 bg-accent text-accent-foreground'
              : 'border-border bg-card hover:bg-muted'
          }`}
        >
          Kompensasi Reversal Entri
        </button>
      </div>

      <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-2">
        {state.error ? (
          <div
            className="sm:col-span-2 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            role="alert"
          >
            {state.error}
          </div>
        ) : null}
        {state.message ? (
          <div
            className="sm:col-span-2 rounded-md border border-success/30 bg-success-surface px-4 py-3 text-sm text-success"
            role="status"
          >
            {state.message}
          </div>
        ) : null}

        {mode === 'reversal' ? (
          <>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="reversesEntryId">Entri Ledger yang Dibatalkan (Reversal)</Label>
              <select
                id="reversesEntryId"
                name="reversesEntryId"
                value={selectedReversalId}
                onChange={(event) => setSelectedReversalId(event.target.value)}
                className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
                required
              >
                <option value="">Pilih entri ledger sumber</option>
                {reversibleEntries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.points_delta > 0 ? `+${entry.points_delta}` : entry.points_delta} poin ·{' '}
                    {entry.entry_type} · {entry.reason.slice(0, 60)}
                  </option>
                ))}
              </select>
            </div>
            <input type="hidden" name="userId" value={selectedEntry?.user_id ?? ''} />
            <input type="hidden" name="campaignId" value={selectedEntry?.campaign_id ?? ''} />
            <input
              type="hidden"
              name="delta"
              value={selectedEntry ? String(-selectedEntry.points_delta) : '0'}
            />
          </>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="adj-userId">Peserta</Label>
              <select
                id="adj-userId"
                name="userId"
                className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
                required
              >
                <option value="">Pilih peserta aktif</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.employee_code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-campaignId">Campaign</Label>
              <select
                id="adj-campaignId"
                name="campaignId"
                className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
                required
              >
                <option value="">Pilih campaign</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-categoryId">Kategori (opsional)</Label>
              <select
                id="adj-categoryId"
                name="categoryId"
                className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="">Umum / Lintas Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-delta">Delta Poin (+ atau -)</Label>
              <Input
                id="adj-delta"
                name="delta"
                type="number"
                step="1"
                placeholder="Contoh: 50 atau -50"
                className="h-11"
                required
              />
            </div>
          </>
        )}

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="adj-reason">Alasan Audit Resmi</Label>
          <textarea
            id="adj-reason"
            name="reason"
            rows={2}
            minLength={3}
            maxLength={2000}
            placeholder="Jelaskan dasar administratif atau koreksi poin (min. 3 karakter)."
            className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-sm"
            required
          />
        </div>

        <div className="sm:col-span-2 flex justify-end">
          <Button
            type="button"
            className="min-h-11"
            disabled={pending || (mode === 'reversal' && !selectedEntry)}
            onClick={() => {
              if (formRef.current?.reportValidity()) {
                setConfirmOpen(true);
              }
            }}
          >
            {pending
              ? 'Memproses...'
              : mode === 'reversal'
                ? 'Catat Reversal Ledger'
                : 'Catat Penyesuaian Poin'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title={
          mode === 'reversal' ? 'Konfirmasi Reversal Point Ledger?' : 'Konfirmasi Penyesuaian Poin?'
        }
        description="Entri Point Ledger bersifat append-only dan tidak dapat dihapus setelah tersimpan. Seluruh tindakan tercatat pada audit_logs."
        confirmLabel="Ya, Catat ke Point Ledger"
        destructive={mode === 'reversal'}
        pending={pending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          formRef.current?.requestSubmit();
        }}
      />
    </div>
  );
}
