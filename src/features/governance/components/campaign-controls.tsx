'use client';

import { useActionState, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Label } from '@/components/ui/input';
import {
  createActivityWithRuleAction,
  createCampaignAction,
  createCategoryAction,
  editDraftCampaignAction,
  enrollCampaignParticipantAction,
  updateCampaignStatusAction,
  type GovernanceActionState,
} from '@/features/governance/actions';
import type { CampaignAdminRow } from '@/features/governance/server';
import { toJakartaDateInputValue } from '@/lib/time/jakarta';

function ActionBanner({ state }: { state: GovernanceActionState }) {
  return (
    <>
      {state.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </div>
      ) : null}
      {state.message ? (
        <div
          className="rounded-md border border-success/30 bg-success-surface px-4 py-3 text-sm text-success"
          role="status"
        >
          {state.message}
        </div>
      ) : null}
    </>
  );
}

export function CreateCampaignForm() {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    createCampaignAction,
    { ok: true },
  );

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <ActionBanner state={state} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="code">Kode campaign</Label>
        <Input id="code" name="code" placeholder="YEC-2027" className="h-11" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="title">Nama campaign</Label>
        <Input id="title" name="title" minLength={3} className="h-11" required />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="description">Deskripsi &amp; instruksi</Label>
        <textarea
          id="description"
          name="description"
          rows={3}
          className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-sm"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="startsAt">Mulai (WIB)</Label>
        <Input id="startsAt" name="startsAt" type="date" className="h-11" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="endsAt">Selesai campaign (WIB)</Label>
        <Input id="endsAt" name="endsAt" type="date" className="h-11" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="submissionDeadlineAt">Batas pengajuan (WIB)</Label>
        <Input
          id="submissionDeadlineAt"
          name="submissionDeadlineAt"
          type="date"
          className="h-11"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="reviewDeadlineAt">Batas review (WIB)</Label>
        <Input
          id="reviewDeadlineAt"
          name="reviewDeadlineAt"
          type="date"
          className="h-11"
          required
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="eligibilityMode">Mode eligibility</Label>
        <select
          id="eligibilityMode"
          name="eligibilityMode"
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="open_all">Terbuka untuk semua peserta aktif</option>
          <option value="enrolled_only">Peserta terdaftar saja</option>
        </select>
      </div>
      <div className="sm:col-span-2 flex justify-end">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? 'Menyimpan...' : 'Buat Campaign Draft'}
        </Button>
      </div>
    </form>
  );
}

export function EditDraftCampaignForm({ campaign }: { campaign: CampaignAdminRow }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    editDraftCampaignAction,
    { ok: true },
  );

  if (campaign.status !== 'draft') return null;

  return (
    <div className="mt-3 border-t border-border pt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="text-xs font-medium text-primary underline-offset-4 hover:underline"
      >
        {open ? 'Tutup Editor Draft' : 'Ubah Detail Draft'}
      </button>

      {open ? (
        <form
          action={action}
          className="mt-3 grid gap-3 rounded-md border border-border bg-muted/30 p-3 sm:grid-cols-2"
        >
          <input type="hidden" name="campaignId" value={campaign.id} />
          <div className="sm:col-span-2">
            <ActionBanner state={state} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`edit-title-${campaign.id}`}>Judul</Label>
            <Input
              id={`edit-title-${campaign.id}`}
              name="title"
              defaultValue={campaign.title}
              className="h-10"
              required
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`edit-desc-${campaign.id}`}>Deskripsi</Label>
            <textarea
              id={`edit-desc-${campaign.id}`}
              name="description"
              defaultValue={campaign.description}
              rows={2}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-start-${campaign.id}`}>Mulai</Label>
            <Input
              id={`edit-start-${campaign.id}`}
              name="startsAt"
              type="date"
              defaultValue={toJakartaDateInputValue(campaign.starts_at)}
              className="h-10"
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-end-${campaign.id}`}>Selesai</Label>
            <Input
              id={`edit-end-${campaign.id}`}
              name="endsAt"
              type="date"
              defaultValue={toJakartaDateInputValue(campaign.ends_at)}
              className="h-10"
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-sub-${campaign.id}`}>Batas Pengajuan</Label>
            <Input
              id={`edit-sub-${campaign.id}`}
              name="submissionDeadlineAt"
              type="date"
              defaultValue={toJakartaDateInputValue(campaign.submission_deadline_at)}
              className="h-10"
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-rev-${campaign.id}`}>Batas Review</Label>
            <Input
              id={`edit-rev-${campaign.id}`}
              name="reviewDeadlineAt"
              type="date"
              defaultValue={toJakartaDateInputValue(
                campaign.review_deadline_at ?? campaign.ends_at,
              )}
              className="h-10"
              required
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`edit-elig-${campaign.id}`}>Eligibility</Label>
            <select
              id={`edit-elig-${campaign.id}`}
              name="eligibilityMode"
              defaultValue={campaign.eligibility_mode}
              className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="open_all">Terbuka untuk semua peserta aktif</option>
              <option value="enrolled_only">Peserta terdaftar saja</option>
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" size="sm" className="min-h-10" disabled={pending}>
              {pending ? 'Menyimpan...' : 'Simpan Perubahan Draft'}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

export function CampaignStatusControls({
  campaignId,
  status,
}: {
  campaignId: string;
  status: string;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    updateCampaignStatusAction,
    { ok: true },
  );
  const [confirmStatus, setConfirmStatus] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const statusInputRef = useRef<HTMLInputElement>(null);

  const options =
    status === 'draft'
      ? ['active']
      : status === 'active'
        ? ['paused', 'closed']
        : status === 'paused'
          ? ['active', 'closed']
          : status === 'closed'
            ? ['finalized', 'archived']
            : [];

  if (!options.length) return null;

  function handleOptionClick(option: string) {
    if (['closed', 'finalized', 'archived'].includes(option)) {
      setConfirmStatus(option);
      return;
    }
    if (!statusInputRef.current) return;
    statusInputRef.current.value = option;
    formRef.current?.requestSubmit();
  }

  return (
    <div className="space-y-2">
      <form ref={formRef} action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="campaignId" value={campaignId} />
        <input ref={statusInputRef} type="hidden" name="status" value="" />
        {state.error ? (
          <span className="basis-full text-xs text-destructive" role="alert">
            {state.error}
          </span>
        ) : null}
        {state.message ? (
          <span className="basis-full text-xs text-success" role="status">
            {state.message}
          </span>
        ) : null}
        {options.map((option) => (
          <button
            key={option}
            type="button"
            disabled={pending}
            onClick={() => handleOptionClick(option)}
            className="min-h-10 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            {option === 'active'
              ? 'Aktifkan'
              : option === 'paused'
                ? 'Jeda'
                : option === 'closed'
                  ? 'Tutup Pengajuan'
                  : option === 'finalized'
                    ? 'Finalisasi & Snapshot'
                    : 'Arsipkan'}
          </button>
        ))}
      </form>

      {confirmStatus ? (
        <ConfirmDialog
          open
          title={
            confirmStatus === 'finalized'
              ? 'Finalisasi campaign dan bekukan ranking?'
              : confirmStatus === 'archived'
                ? 'Arsipkan campaign ini?'
                : 'Tutup pengajuan campaign?'
          }
          description={
            confirmStatus === 'finalized'
              ? 'Snapshot Master, Regional, dan Kategori akan dibekukan dari Point Ledger. Status finalized tidak dapat dikembalikan ke aktif.'
              : confirmStatus === 'archived'
                ? 'Campaign yang diarsipkan bersifat final dan tidak dapat diubah lagi.'
                : 'Employee tidak dapat mengirim pengajuan baru setelah campaign ditutup.'
          }
          confirmLabel="Ya, Lanjutkan"
          destructive={confirmStatus === 'archived'}
          pending={pending}
          onCancel={() => setConfirmStatus(null)}
          onConfirm={() => {
            if (statusInputRef.current) {
              statusInputRef.current.value = confirmStatus;
            }
            setConfirmStatus(null);
            formRef.current?.requestSubmit();
          }}
        />
      ) : null}
    </div>
  );
}

export function CreateCategoryForm() {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    createCategoryAction,
    { ok: true },
  );

  return (
    <form action={action} className="space-y-3">
      <ActionBanner state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="cat-code">Kode Kategori</Label>
          <Input
            id="cat-code"
            name="code"
            placeholder="INNOVATION_SPRINT"
            className="h-11"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cat-name">Nama Kategori</Label>
          <Input
            id="cat-name"
            name="name"
            placeholder="Innovation Sprint"
            className="h-11"
            required
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cat-desc">Deskripsi</Label>
        <Input
          id="cat-desc"
          name="description"
          placeholder="Kategori aktivitas baru tanpa ubah kode"
          className="h-11"
        />
      </div>
      <Button type="submit" variant="outline" className="min-h-11 w-full" disabled={pending}>
        {pending ? 'Menyimpan...' : 'Tambah Kategori Baru'}
      </Button>
    </form>
  );
}

export function CreateActivityRuleForm({
  campaigns,
  categories,
}: {
  campaigns: Array<{ id: string; title: string }>;
  categories: Array<{ id: string; name: string; is_submittable?: boolean }>;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    createActivityWithRuleAction,
    { ok: true },
  );
  const [ruleType, setRuleType] = useState('fixed');

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <ActionBanner state={state} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="act-campaignId">Campaign</Label>
        <select
          id="act-campaignId"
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
        <Label htmlFor="act-categoryId">Kategori</Label>
        <select
          id="act-categoryId"
          name="categoryId"
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
          required
        >
          <option value="">Pilih kategori</option>
          {categories
            .filter((cat) => cat.is_submittable !== false)
            .map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="act-code">Kode Aktivitas</Label>
        <Input
          id="act-code"
          name="code"
          placeholder="YEC_EVENT_VOLUNTEER"
          className="h-11"
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="act-name">Nama Aktivitas</Label>
        <Input
          id="act-name"
          name="name"
          placeholder="Kontributor Edukasi"
          className="h-11"
          required
        />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="act-ruleName">Nama Aturan Poin (v1)</Label>
        <Input
          id="act-ruleName"
          name="ruleName"
          placeholder="Aturan Demo Aktivitas v1"
          className="h-11"
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="act-ruleType">Tipe Aturan Aman</Label>
        <select
          id="act-ruleType"
          name="ruleType"
          value={ruleType}
          onChange={(event) => setRuleType(event.target.value)}
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="fixed">Fixed Points</option>
          <option value="points_per_quantity">Points per Quantity</option>
          <option value="threshold">Threshold</option>
          <option value="milestone">Milestone</option>
          <option value="authorized_bonus">Authorized Bonus</option>
          <option value="authorized_penalty">Authorized Penalty</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="act-roundingMode">Pembulatan</Label>
        <select
          id="act-roundingMode"
          name="roundingMode"
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="nearest_integer">Nearest Integer</option>
          <option value="floor">Floor</option>
          <option value="ceiling">Ceiling</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="act-basePoints">Poin Dasar</Label>
        <Input
          id="act-basePoints"
          name="basePoints"
          type="number"
          min="0"
          defaultValue="50"
          className="h-11"
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="act-maxPoints">Poin Maksimal</Label>
        <Input
          id="act-maxPoints"
          name="maxPoints"
          type="number"
          min="0"
          defaultValue="200"
          className="h-11"
          required
        />
      </div>
      {ruleType === 'points_per_quantity' ? (
        <div className="space-y-1.5">
          <Label htmlFor="act-pointsPerUnit">Poin per Unit Kuantitas</Label>
          <Input
            id="act-pointsPerUnit"
            name="pointsPerUnit"
            type="number"
            min="0"
            step="0.5"
            defaultValue="25"
            className="h-11"
          />
        </div>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="act-maxClaimQuantity">Maksimal Kuantitas Klaim (opsional)</Label>
        <Input
          id="act-maxClaimQuantity"
          name="maxClaimQuantity"
          type="number"
          min="1"
          step="1"
          className="h-11"
        />
      </div>
      <div className="sm:col-span-2 flex justify-end">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? 'Menyimpan...' : 'Simpan Aktivitas & Aturan Poin'}
        </Button>
      </div>
    </form>
  );
}

export function EnrollParticipantForm({
  campaigns,
  profiles,
}: {
  campaigns: Array<{ id: string; title: string }>;
  profiles: Array<{ id: string; full_name: string; employee_code: string }>;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    enrollCampaignParticipantAction,
    { ok: true },
  );

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <div className="sm:col-span-3">
        <ActionBanner state={state} />
      </div>
      <select
        name="campaignId"
        aria-label="Pilih campaign untuk eligibility"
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
      <select
        name="userId"
        aria-label="Pilih peserta"
        className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
        required
      >
        <option value="">Pilih peserta</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.full_name} ({p.employee_code})
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <select
          name="eligibilityStatus"
          aria-label="Status eligibility"
          className="h-11 flex-1 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="eligible">Eligible</option>
          <option value="ineligible">Ineligible</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
        <Button type="submit" className="min-h-11 shrink-0" disabled={pending}>
          {pending ? '...' : 'Simpan'}
        </Button>
      </div>
    </form>
  );
}
