'use client';

import { useActionState, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Label } from '@/components/ui/input';
import {
  assignRewardAction,
  createRewardAction,
  updateRewardAwardStatusAction,
  type GovernanceActionState,
} from '@/features/governance/actions';

interface RewardRow {
  id: string;
  title: string;
  is_active: boolean;
}
interface CampaignRow {
  id: string;
  title: string;
}
interface ProfileRow {
  id: string;
  employee_code: string;
  full_name: string;
}

export function CreateRewardForm({ campaigns }: { campaigns: CampaignRow[] }) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    createRewardAction,
    { ok: true },
  );

  return (
    <form action={action} className="space-y-3">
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
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rew-code">Kode Reward</Label>
          <Input id="rew-code" name="code" placeholder="TOP_REGION_Q4" className="h-11" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rew-title">Judul Reward</Label>
          <Input
            id="rew-title"
            name="title"
            placeholder="Best Regional Performer"
            className="h-11"
            required
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rew-campaign">Campaign (opsional)</Label>
          <select
            id="rew-campaign"
            name="campaignId"
            className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="">Lintas Campaign</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rew-type">Jenis Reward</Label>
          <select
            id="rew-type"
            name="rewardType"
            className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="recognition">Pengakuan / Sertifikat</option>
            <option value="tier_badge">Tier Badge</option>
            <option value="merchandise_placeholder">Merchandise (Placeholder)</option>
          </select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rew-minPoints">Syarat Poin Minimum</Label>
          <Input
            id="rew-minPoints"
            name="minPointsRequired"
            type="number"
            min="0"
            className="h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rew-quota">Kuota (opsional)</Label>
          <Input id="rew-quota" name="quota" type="number" min="1" className="h-11" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rew-desc">Deskripsi &amp; Ketentuan</Label>
        <textarea
          id="rew-desc"
          name="description"
          rows={2}
          className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
        />
      </div>
      <Button type="submit" variant="outline" className="min-h-11 w-full" disabled={pending}>
        {pending ? 'Menyimpan...' : 'Tambah ke Katalog Reward'}
      </Button>
    </form>
  );
}

export function RewardAssignmentForm({
  rewards,
  campaigns,
  profiles,
}: {
  rewards: RewardRow[];
  campaigns: CampaignRow[];
  profiles: ProfileRow[];
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    assignRewardAction,
    { ok: true },
  );
  return (
    <form action={action} className="space-y-4">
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
        <Label htmlFor="rewardId">Reward</Label>
        <select
          id="rewardId"
          name="rewardId"
          required
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="">Pilih reward</option>
          {rewards
            .filter((item) => item.is_active)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="campaignId">Campaign</Label>
        <select
          id="campaignId"
          name="campaignId"
          required
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="">Pilih campaign</option>
          {campaigns.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="participantId">Peserta</Label>
        <select
          id="participantId"
          name="participantId"
          required
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="">Pilih peserta</option>
          {profiles.map((item) => (
            <option key={item.id} value={item.id}>
              {item.full_name} — {item.employee_code}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="notes">Catatan</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={2000}
          className="w-full rounded-md border border-input bg-card px-3 py-3 text-sm"
        />
      </div>
      <Button type="submit" className="min-h-11 w-full" disabled={pending}>
        {pending ? 'Menetapkan...' : 'Tetapkan Reward'}
      </Button>
    </form>
  );
}

export function RewardAwardStatusControls({
  awardId,
  currentStatus,
}: {
  awardId: string;
  currentStatus: string;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    updateRewardAwardStatusAction,
    { ok: true },
  );
  const [confirmTarget, setConfirmTarget] = useState<'fulfilled' | 'revoked' | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLInputElement>(null);

  if (currentStatus === 'fulfilled' || currentStatus === 'revoked') return null;

  return (
    <div className="space-y-1">
      <form ref={formRef} action={action} className="flex flex-wrap gap-2">
        <input type="hidden" name="awardId" value={awardId} />
        <input ref={statusRef} type="hidden" name="status" value="" />
        <button
          type="button"
          disabled={pending}
          onClick={() => setConfirmTarget('fulfilled')}
          className="min-h-9 rounded-md border border-brand-success/40 bg-success-surface px-2.5 text-xs font-medium text-success hover:opacity-90"
        >
          Tandai Terkirim
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setConfirmTarget('revoked')}
          className="min-h-9 rounded-md border border-destructive/30 bg-destructive/10 px-2.5 text-xs font-medium text-destructive hover:opacity-90"
        >
          Cabut
        </button>
      </form>
      {state.error ? <p className="text-xs text-destructive">{state.error}</p> : null}

      {confirmTarget ? (
        <ConfirmDialog
          open
          title={
            confirmTarget === 'fulfilled'
              ? 'Tandai reward sudah didistribusi?'
              : 'Cabut penetapan reward?'
          }
          description={
            confirmTarget === 'fulfilled'
              ? 'Status penghargaan akan diubah menjadi Terkirim / Selesai dan dicatat di audit log.'
              : 'Penghargaan akan dicabut dari daftar penerima aktif dan dicatat di audit log.'
          }
          confirmLabel={confirmTarget === 'fulfilled' ? 'Ya, Tandai Selesai' : 'Ya, Cabut'}
          destructive={confirmTarget === 'revoked'}
          pending={pending}
          onCancel={() => setConfirmTarget(null)}
          onConfirm={() => {
            if (statusRef.current) statusRef.current.value = confirmTarget;
            setConfirmTarget(null);
            formRef.current?.requestSubmit();
          }}
        />
      ) : null}
    </div>
  );
}
