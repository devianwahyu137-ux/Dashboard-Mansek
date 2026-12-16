'use client';

import { useActionState, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import { adjustLedgerAction, type GovernanceActionState } from '@/features/governance/actions';
import { formatLedgerEntryLabel } from '@/lib/presentation/labels';
import { formatJakartaDateOnly } from '@/lib/time/jakarta';

interface LedgerEntryOption {
  id: string;
  user_id: string;
  campaign_id: string;
  entry_type: string;
  points_delta: number;
  reason: string;
  created_at: string;
  participantName?: string;
  campaignTitle?: string;
}

export function LedgerAdjustmentForm({
  profiles,
  campaigns,
  categories,
  reversibleEntries,
}: {
  profiles: Array<{ id: string; full_name: string; employee_code: string }>;
  campaigns: Array<{ id: string; title: string; status: string }>;
  categories: Array<{ id: string; name: string }>;
  reversibleEntries: LedgerEntryOption[];
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    async (prev, formData) => {
      try {
        return await adjustLedgerAction(prev, formData);
      } finally {
        setConfirmOpen(false);
      }
    },
    { ok: true },
  );
  const [mode, setMode] = useState<'adjustment' | 'reversal'>('adjustment');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedReversalId, setSelectedReversalId] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const selectedEntry = reversibleEntries.find((e) => e.id === selectedReversalId);
  const adjustableCampaigns = campaigns.filter((c) => ['active', 'closed'].includes(c.status));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={mode === 'adjustment' ? 'default' : 'outline'}
          onClick={() => setMode('adjustment')}
        >
          Penyesuaian Poin Terkontrol
        </Button>
        <Button
          type="button"
          variant={mode === 'reversal' ? 'default' : 'outline'}
          onClick={() => setMode('reversal')}
        >
          Pembatalan Kompensasi Entri
        </Button>
      </div>

      <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-2">
        {state.error ? (
          <div className="sm:col-span-2">
            <StateBanner tone="error" description={state.error} />
          </div>
        ) : null}
        {state.ok && state.message ? (
          <div className="sm:col-span-2">
            <StateBanner tone="success" description={state.message} />
          </div>
        ) : null}

        {mode === 'reversal' ? (
          <>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="reversesEntryId">Pilih Entri Poin yang Akan Dibatalkan</Label>
              <Select
                id="reversesEntryId"
                name="reversesEntryId"
                value={selectedReversalId}
                onChange={(event) => setSelectedReversalId(event.target.value)}
                required
              >
                <option value="">Pilih entri sumber</option>
                {reversibleEntries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.points_delta > 0 ? `+${entry.points_delta}` : entry.points_delta} poin ·{' '}
                    {entry.participantName ?? 'Peserta'} · {entry.campaignTitle ?? 'Kompetisi'} ·{' '}
                    {formatLedgerEntryLabel(entry.entry_type)} ·{' '}
                    {formatJakartaDateOnly(entry.created_at)}
                  </option>
                ))}
              </Select>
            </div>

            {selectedEntry ? (
              <div className="sm:col-span-2 rounded-xl border border-brand-gold/40 bg-accent/25 p-3.5 text-xs space-y-1">
                <p className="font-semibold text-foreground">Pratinjau Entri Kompensasi</p>
                <p className="text-muted-foreground">
                  Peserta:{' '}
                  <strong className="text-foreground">{selectedEntry.participantName}</strong> ·
                  Kompetisi:{' '}
                  <strong className="text-foreground">{selectedEntry.campaignTitle}</strong>
                </p>
                <p className="text-muted-foreground">
                  Nilai dibalik:{' '}
                  <strong className="text-destructive tabular-nums">
                    {-selectedEntry.points_delta > 0
                      ? `+${-selectedEntry.points_delta}`
                      : -selectedEntry.points_delta}{' '}
                    poin
                  </strong>{' '}
                  (entri asli tetap dipertahankan untuk audit).
                </p>
              </div>
            ) : null}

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
              <Label htmlFor="adj-userId">Peserta Aktif</Label>
              <Select id="adj-userId" name="userId" required>
                <option value="">Pilih peserta aktif</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.employee_code})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-campaignId">Kompetisi Aktif / Ditutup</Label>
              <Select id="adj-campaignId" name="campaignId" required>
                <option value="">Pilih kompetisi</option>
                {adjustableCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-categoryId">Kategori (Opsional)</Label>
              <Select id="adj-categoryId" name="categoryId">
                <option value="">Umum / Lintas Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-delta">Perubahan Poin (+ atau -)</Label>
              <Input
                id="adj-delta"
                name="delta"
                type="number"
                step="1"
                placeholder="Contoh: 50 atau -25"
                required
              />
            </div>
          </>
        )}

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="adj-reason">Alasan Administrasi Resmi</Label>
          <Textarea
            id="adj-reason"
            name="reason"
            rows={2}
            minLength={3}
            maxLength={2000}
            placeholder="Jelaskan dasar administratif atau koreksi poin secara jelas (min. 3 karakter)."
            required
          />
        </div>

        <div className="flex justify-end sm:col-span-2">
          <Button
            type="button"
            size="lg"
            disabled={
              pending ||
              (mode === 'reversal' && !selectedEntry) ||
              (mode === 'adjustment' && adjustableCampaigns.length === 0)
            }
            onClick={() => {
              if (formRef.current?.reportValidity()) {
                setConfirmOpen(true);
              }
            }}
          >
            {pending
              ? 'Memproses...'
              : mode === 'reversal'
                ? 'Catat Kompensasi Pembatalan'
                : 'Catat Penyesuaian Poin'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title={
          mode === 'reversal'
            ? 'Konfirmasi pembatalan kompensasi poin?'
            : 'Konfirmasi pencatatan penyesuaian poin?'
        }
        description={
          mode === 'reversal' && selectedEntry
            ? `Membalik entri ${selectedEntry.participantName ?? 'peserta'} pada ${selectedEntry.campaignTitle ?? 'kompetisi'} sebesar ${-selectedEntry.points_delta > 0 ? `+${-selectedEntry.points_delta}` : -selectedEntry.points_delta} poin. Catatan asli tetap tersimpan untuk audit.`
            : 'Catatan poin disimpan secara permanen dan tidak dapat dihapus setelah tersimpan. Seluruh tindakan tercatat pada jejak audit.'
        }
        confirmLabel="Ya, Catat Sekarang"
        destructive={mode === 'reversal'}
        pending={pending}
        onCancel={() => {
          if (!pending) setConfirmOpen(false);
        }}
        onConfirm={() => {
          formRef.current?.requestSubmit();
        }}
      />
    </div>
  );
}
