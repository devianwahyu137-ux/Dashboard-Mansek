'use client';

import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { useActionState, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import {
  assignRewardAction,
  createRewardAction,
  toggleRewardActiveAction,
  updateRewardAwardStatusAction,
  type GovernanceActionState,
} from '@/features/governance/actions';
import { formatCampaignStatusLabel } from '@/lib/presentation/labels';

interface RewardRow {
  id: string;
  campaign_id: string | null;
  title: string;
  reward_type: string;
  min_points_required: number | null;
  max_rank_required?: number | null;
  requires_finalized_campaign?: boolean;
  quota: number | null;
  is_active: boolean;
}
interface CampaignRow {
  id: string;
  title: string;
  status: string;
}
interface ProfileRow {
  id: string;
  employee_code: string;
  full_name: string;
}
interface BalanceRow {
  user_id: string;
  campaign_id: string;
  total_points: number | null;
}
interface SnapshotRow {
  campaign_id: string;
  user_id: string;
  rank_position: number;
}
interface ActiveAwardRow {
  reward_id: string;
  campaign_id: string | null;
  user_id: string;
  status: string;
}

function slugRewardCode(title: string): string {
  const cleaned = title
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned.length >= 3 ? cleaned : `REW_${Date.now().toString().slice(-5)}`;
}

export function CreateRewardForm({ campaigns }: { campaigns: CampaignRow[] }) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    createRewardAction,
    { ok: true },
  );
  const [title, setTitle] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? '');
  const [rewardType, setRewardType] = useState('recognition');
  const [maxRankRequired, setMaxRankRequired] = useState('');
  const [requiresFinalized, setRequiresFinalized] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const effectiveCode = customCode.trim() || slugRewardCode(title);

  return (
    <form action={action} className="space-y-4">
      {state.error ? <StateBanner tone="error" description={state.error} /> : null}
      {state.ok && state.message ? (
        <StateBanner tone="success" description={state.message} />
      ) : null}

      <input type="hidden" name="code" value={effectiveCode} />
      {!advancedOpen ? (
        <input type="hidden" name="maxRankRequired" value={maxRankRequired} />
      ) : null}
      <input
        type="hidden"
        name="requiresFinalizedCampaign"
        value={String(requiresFinalized || Boolean(maxRankRequired))}
      />

      <div className="space-y-1.5">
        <Label htmlFor="rew-title">Judul Program Reward</Label>
        <Input
          id="rew-title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Contoh: Apresiasi Top Performer Wilayah"
          required
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rew-campaign">Kompetisi Terkait</Label>
          <Select
            id="rew-campaign"
            name="campaignId"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
          >
            <option value="">Lintas Kompetisi (Umum)</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rew-type">Kategori Bentuk Reward</Label>
          <Select
            id="rew-type"
            name="rewardType"
            value={rewardType}
            onChange={(e) => setRewardType(e.target.value)}
          >
            <option value="recognition">Penghargaan / Sertifikat</option>
            <option value="tier_badge">Lencana Pencapaian</option>
            <option value="merchandise_placeholder">Apresiasi Merchandise (Demo)</option>
            <option value="incentive_placeholder">Insentif Program (Demo)</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rew-minPoints">Syarat Poin Minimal</Label>
          <Input
            id="rew-minPoints"
            name="minPointsRequired"
            type="number"
            min="0"
            placeholder="Contoh: 100"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rew-quota">Kuota Penerima (Opsional)</Label>
          <Input id="rew-quota" name="quota" type="number" min="1" placeholder="Tanpa batas" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rew-desc">Ketentuan &amp; Deskripsi untuk Peserta</Label>
        <Textarea
          id="rew-desc"
          name="description"
          rows={2}
          placeholder="Jelaskan syarat pencapaian atau finalisasi klasemen."
        />
      </div>

      <div className="rounded-xl border border-border bg-elevated/60 p-3.5">
        <button
          type="button"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-foreground"
        >
          <span>Syarat Lanjutan (Peringkat Final Top-N &amp; Kode)</span>
          {advancedOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </button>

        {advancedOpen ? (
          <div className="mt-3 grid gap-3 border-t border-border/80 pt-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="rew-maxRank">Batas Peringkat Final (Top N)</Label>
              <Input
                id="rew-maxRank"
                name="maxRankRequired"
                type="number"
                min="1"
                value={maxRankRequired}
                onChange={(e) => {
                  setMaxRankRequired(e.target.value);
                  if (e.target.value) setRequiresFinalized(true);
                }}
                placeholder="Contoh: 3 untuk Top 3"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="rew-customCode">Kode Referensi Internal</Label>
              <Input
                id="rew-customCode"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                placeholder={`Otomatis: ${effectiveCode}`}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-foreground sm:col-span-2 cursor-pointer">
              <input
                type="checkbox"
                checked={requiresFinalized || Boolean(maxRankRequired)}
                disabled={Boolean(maxRankRequired)}
                onChange={(e) => setRequiresFinalized(e.target.checked)}
                className="h-4 w-4 rounded border-input disabled:opacity-60"
              />
              <span>
                Wajibkan kompetisi berstatus Final sebelum reward dapat ditetapkan
                {maxRankRequired ? ' (otomatis aktif karena syarat Top N)' : ''}
              </span>
            </label>
          </div>
        ) : null}
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? 'Menyimpan...' : 'Tambah ke Katalog Reward'}
      </Button>
    </form>
  );
}

export function ToggleRewardActiveButton({
  rewardId,
  isActive,
}: {
  rewardId: string;
  isActive: boolean;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    toggleRewardActiveAction,
    { ok: true },
  );

  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="rewardId" value={rewardId} />
      <input type="hidden" name="isActive" value={isActive ? 'false' : 'true'} />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {isActive ? 'Nonaktifkan' : 'Aktifkan'}
      </Button>
      {state.error ? <span className="text-xs text-destructive">{state.error}</span> : null}
    </form>
  );
}

export function RewardAssignmentForm({
  rewards,
  campaigns,
  profiles,
  balances,
  snapshots,
  activeAwards,
}: {
  rewards: RewardRow[];
  campaigns: CampaignRow[];
  profiles: ProfileRow[];
  balances: BalanceRow[];
  snapshots: SnapshotRow[];
  activeAwards: ActiveAwardRow[];
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    assignRewardAction,
    { ok: true },
  );

  const activeRewards = rewards.filter((item) => item.is_active);
  const [rewardId, setRewardId] = useState(activeRewards[0]?.id ?? '');
  const selectedReward = activeRewards.find((r) => r.id === rewardId);
  const [campaignId, setCampaignId] = useState(
    selectedReward?.campaign_id ?? campaigns[0]?.id ?? '',
  );
  const [participantId, setParticipantId] = useState('');

  const balanceMap = new Map<string, number>();
  for (const row of balances) {
    const key = `${row.user_id}:${row.campaign_id}`;
    balanceMap.set(key, (balanceMap.get(key) ?? 0) + Number(row.total_points ?? 0));
  }
  const snapshotRankMap = new Map<string, number>();
  for (const row of snapshots) {
    const key = `${row.user_id}:${row.campaign_id}`;
    if (!snapshotRankMap.has(key)) {
      snapshotRankMap.set(key, row.rank_position);
    }
  }

  const selectedCampaign = campaigns.find((c) => c.id === campaignId);
  const verifiedPoints =
    participantId && campaignId ? (balanceMap.get(`${participantId}:${campaignId}`) ?? 0) : 0;

  const finalRank =
    participantId && campaignId
      ? (snapshotRankMap.get(`${participantId}:${campaignId}`) ?? null)
      : null;

  const usedQuota = selectedReward
    ? activeAwards.filter((a) => a.reward_id === selectedReward.id && a.status !== 'revoked').length
    : 0;

  const alreadyAwarded = Boolean(
    selectedReward &&
    participantId &&
    activeAwards.some(
      (a) =>
        a.reward_id === selectedReward.id &&
        a.user_id === participantId &&
        (a.campaign_id ?? '') === (campaignId ?? '') &&
        a.status !== 'revoked',
    ),
  );

  const needsFinalized = Boolean(
    selectedReward?.requires_finalized_campaign || selectedReward?.max_rank_required,
  );
  const finalizedOk = !needsFinalized || selectedCampaign?.status === 'finalized';
  const pointsOk =
    selectedReward?.min_points_required === null ||
    selectedReward?.min_points_required === undefined ||
    verifiedPoints >= selectedReward.min_points_required;
  const rankOk =
    !selectedReward?.max_rank_required ||
    (finalRank !== null && finalRank <= selectedReward.max_rank_required);
  const quotaOk =
    selectedReward?.quota === null ||
    selectedReward?.quota === undefined ||
    usedQuota < selectedReward.quota;

  const readyToAssign = Boolean(
    selectedReward &&
    campaignId &&
    participantId &&
    finalizedOk &&
    pointsOk &&
    rankOk &&
    quotaOk &&
    !alreadyAwarded,
  );

  return (
    <form action={action} className="space-y-4">
      {state.error ? <StateBanner tone="error" description={state.error} /> : null}
      {state.ok && state.message ? (
        <StateBanner tone="success" description={state.message} />
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="rewardId">Pilih Program Reward</Label>
        <Select
          id="rewardId"
          name="rewardId"
          value={rewardId}
          onChange={(e) => {
            const nextId = e.target.value;
            setRewardId(nextId);
            const nextReward = activeRewards.find((r) => r.id === nextId);
            if (nextReward?.campaign_id) {
              setCampaignId(nextReward.campaign_id);
            }
          }}
          required
        >
          <option value="">Pilih reward</option>
          {activeRewards.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
              {item.min_points_required !== null ? ` (Min. ${item.min_points_required} poin)` : ''}
              {item.max_rank_required ? ` (Top ${item.max_rank_required})` : ''}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="campaignId">Kompetisi</Label>
          <Select
            id="campaignId"
            name="campaignId"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            required
          >
            <option value="">Pilih kompetisi</option>
            {campaigns
              .filter(
                (item) => !selectedReward?.campaign_id || item.id === selectedReward.campaign_id,
              )
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} ({formatCampaignStatusLabel(item.status)})
                </option>
              ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="participantId">Kandidat Penerima</Label>
          <Select
            id="participantId"
            name="participantId"
            value={participantId}
            onChange={(e) => setParticipantId(e.target.value)}
            required
          >
            <option value="">Pilih peserta aktif</option>
            {profiles.map((item) => {
              const pts = campaignId ? (balanceMap.get(`${item.id}:${campaignId}`) ?? 0) : 0;
              const rank = campaignId ? snapshotRankMap.get(`${item.id}:${campaignId}`) : undefined;
              return (
                <option key={item.id} value={item.id}>
                  {item.full_name} ({item.employee_code}
                  {campaignId ? ` · ${pts} poin` : ''}
                  {rank ? ` · #${rank}` : ''})
                </option>
              );
            })}
          </Select>
        </div>
      </div>

      {/* Real-time Eligibility Check Card */}
      {selectedReward ? (
        <div className="space-y-2 rounded-xl border border-border bg-elevated/70 p-3.5 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Pemeriksaan Kelayakan Sebelum Penetapan</span>
          </p>
          <ul className="space-y-1 text-muted-foreground">
            {selectedReward.quota !== null ? (
              <li className={quotaOk ? 'text-success' : 'text-destructive'}>
                • Kuota terpakai: {usedQuota} / {selectedReward.quota} penerima
              </li>
            ) : null}
            {needsFinalized ? (
              <li className={finalizedOk ? 'text-success' : 'text-destructive'}>
                • Status finalisasi:{' '}
                {finalizedOk
                  ? 'Kompetisi sudah difinalisasi'
                  : 'Membutuhkan finalisasi kompetisi terlebih dahulu'}
              </li>
            ) : null}
            {participantId ? (
              <>
                {selectedReward.min_points_required !== null ? (
                  <li className={pointsOk ? 'text-success' : 'text-destructive'}>
                    • Poin peserta: {verifiedPoints} / syarat min.{' '}
                    {selectedReward.min_points_required} poin
                  </li>
                ) : null}
                {selectedReward.max_rank_required ? (
                  <li className={rankOk ? 'text-success' : 'text-destructive'}>
                    • Peringkat final:{' '}
                    {finalRank ? `#${finalRank}` : 'Belum tercatat di peringkat final'} / syarat Top{' '}
                    {selectedReward.max_rank_required}
                  </li>
                ) : null}
                {alreadyAwarded ? (
                  <li className="text-destructive">
                    • Peserta sudah ditetapkan sebagai penerima aktif reward ini
                  </li>
                ) : null}
              </>
            ) : (
              <li>• Pilih peserta untuk memeriksa poin terverifikasi &amp; peringkatnya.</li>
            )}
          </ul>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="rew-assign-notes">Catatan Administrasi (Opsional)</Label>
        <Textarea
          id="rew-assign-notes"
          name="notes"
          rows={2}
          maxLength={2000}
          placeholder="Keterangan serah terima atau catatan pengakuan resmi."
        />
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={pending || (Boolean(participantId) && !readyToAssign)}
      >
        {pending ? 'Menetapkan...' : 'Tetapkan Reward ke Peserta'}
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
  const [confirmTarget, setConfirmTarget] = useState<'awarded' | 'fulfilled' | 'revoked' | null>(
    null,
  );
  const [revokeReason, setRevokeReason] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLInputElement>(null);
  const reasonRef = useRef<HTMLInputElement>(null);

  if (currentStatus === 'fulfilled' || currentStatus === 'revoked') return null;

  return (
    <div className="space-y-1.5">
      <form ref={formRef} action={action} className="flex flex-wrap gap-2">
        <input type="hidden" name="awardId" value={awardId} />
        <input ref={statusRef} type="hidden" name="status" value="" />
        <input ref={reasonRef} type="hidden" name="reason" value="" />

        {currentStatus === 'pending_fulfillment' ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => setConfirmTarget('awarded')}
          >
            Konfirmasi Ditetapkan
          </Button>
        ) : null}

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => setConfirmTarget('fulfilled')}
          className="border-brand-success/40 bg-success-surface text-success hover:bg-success-surface/80"
        >
          Tandai Terkirim
        </Button>

        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => setConfirmTarget('revoked')}
        >
          Cabut
        </Button>
      </form>
      {state.error ? <p className="text-xs text-destructive">{state.error}</p> : null}

      {confirmTarget ? (
        <ConfirmDialog
          open
          title={
            confirmTarget === 'fulfilled'
              ? 'Tandai reward sudah didistribusi?'
              : confirmTarget === 'awarded'
                ? 'Konfirmasi penetapan resmi reward?'
                : 'Cabut penetapan reward?'
          }
          description={
            confirmTarget === 'fulfilled'
              ? 'Status berubah menjadi Terkirim dan peserta menerima notifikasi. Status terkirim bersifat final.'
              : confirmTarget === 'awarded'
                ? 'Status berubah menjadi Ditetapkan dan siap didistribusikan.'
                : 'Penghargaan akan dicabut dari penerima aktif, kuota kembali tersedia, dan tercatat di jejak audit.'
          }
          confirmLabel={
            confirmTarget === 'revoked' ? 'Ya, Cabut Penghargaan' : 'Ya, Perbarui Status'
          }
          destructive={confirmTarget === 'revoked'}
          pending={pending}
          onCancel={() => {
            setConfirmTarget(null);
            setRevokeReason('');
          }}
          onConfirm={() => {
            if (statusRef.current) statusRef.current.value = confirmTarget;
            if (reasonRef.current) reasonRef.current.value = revokeReason.trim();
            setConfirmTarget(null);
            formRef.current?.requestSubmit();
          }}
        >
          {confirmTarget === 'revoked' ? (
            <div className="space-y-1.5 pt-2">
              <Label htmlFor={`revoke-reason-${awardId}`} className="text-xs">
                Alasan pencabutan (opsional namun dianjurkan)
              </Label>
              <Input
                id={`revoke-reason-${awardId}`}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Contoh: Penyesuaian setelah koreksi poin atau pergantian kandidat"
              />
            </div>
          ) : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
