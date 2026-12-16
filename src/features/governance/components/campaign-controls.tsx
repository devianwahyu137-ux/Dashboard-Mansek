'use client';

import { ChevronDown, ChevronUp, Eye, Layers, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useActionState, useRef, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  createActivityWithRuleAction,
  createCampaignAction,
  createCategoryAction,
  createPointRuleVersionAction,
  editDraftCampaignAction,
  enrollCampaignParticipantAction,
  toggleActivityActiveAction,
  updateCampaignStatusAction,
  type GovernanceActionState,
} from '@/features/governance/actions';
import type { CampaignAdminRow } from '@/features/governance/server';
import { computeEstimatedPoints } from '@/features/submissions/scoring';
import {
  formatEligibilityModeLabel,
  formatRoundingLabel,
  formatRuleTypeLabel,
} from '@/lib/presentation/labels';
import {
  formatJakartaDateOnly,
  formatJakartaDateTime,
  toJakartaDateInputValue,
} from '@/lib/time/jakarta';

interface MilestoneTier {
  threshold: number;
  points: number;
}

interface DemoTemplate {
  key: 'general' | 'trading' | 'rating';
  label: string;
  categoryKeyword: string;
  name: string;
  description: string;
  ruleName: string;
  ruleType: 'fixed' | 'points_per_quantity' | 'threshold';
  basePoints: number;
  maxPoints: number;
  pointsPerUnit: number;
  maxClaimQuantity: string;
  milestones: MilestoneTier[];
  requiresAttachment: boolean;
}

const DEMO_TEMPLATES: readonly DemoTemplate[] = [
  {
    key: 'general',
    label: 'Contoh: General Event',
    categoryKeyword: 'GENERAL',
    name: 'Partisipasi Event / Edukasi Area 3',
    description: 'Kehadiran atau kontribusi aktif pada acara internal Area 3.',
    ruleName: 'Skor Tetap Kehadiran Event',
    ruleType: 'fixed',
    basePoints: 50,
    maxPoints: 50,
    pointsPerUnit: 0,
    maxClaimQuantity: '1',
    milestones: [],
    requiresAttachment: false,
  },
  {
    key: 'trading',
    label: 'Contoh: Trading Saham',
    categoryKeyword: 'TRADING',
    name: 'Pencapaian Aktivitas Trading Area 3',
    description:
      'Klaim unit pencapaian trading dengan skema poin per kuantitas (sesuai aturan kompetisi).',
    ruleName: 'Skor Kuantitas Trading',
    ruleType: 'points_per_quantity',
    basePoints: 10,
    maxPoints: 250,
    pointsPerUnit: 10,
    maxClaimQuantity: '25',
    milestones: [],
    requiresAttachment: true,
  },
  {
    key: 'rating',
    label: 'Contoh: Rating Racing',
    categoryKeyword: 'RATING',
    name: 'Sprint Rating Layanan Cabang',
    description: 'Penghargaan bertingkat berdasarkan pencapaian skor atau rating periode berjalan.',
    ruleName: 'Tier Pencapaian Rating',
    ruleType: 'threshold',
    basePoints: 0,
    maxPoints: 150,
    pointsPerUnit: 0,
    maxClaimQuantity: '10',
    milestones: [
      { threshold: 3, points: 50 },
      { threshold: 5, points: 100 },
      { threshold: 8, points: 150 },
    ],
    requiresAttachment: true,
  },
];

function slugCode(input: string, fallbackPrefix: string): string {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return cleaned.length >= 3 ? cleaned : `${fallbackPrefix}_${Date.now().toString().slice(-5)}`;
}

function ActionBanner({ state }: { state: GovernanceActionState }) {
  return (
    <>
      {state.error ? <StateBanner tone="error" description={state.error} /> : null}
      {state.ok && state.message ? (
        <StateBanner tone="success" description={state.message} />
      ) : null}
    </>
  );
}

export function CreateCampaignForm() {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    createCampaignAction,
    { ok: true },
  );
  const todayWib = toJakartaDateInputValue(new Date()) || '2026-12-01';
  const defaultMonthStart = `${todayWib.slice(0, 7)}-01`;
  const [yStr, mStr] = todayWib.slice(0, 7).split('-');
  const lastDayOfMonth = new Date(
    Date.UTC(Number(yStr) || 2026, Number(mStr) || 12, 0),
  ).getUTCDate();
  const defaultMonthEnd = `${todayWib.slice(0, 7)}-${String(lastDayOfMonth).padStart(2, '0')}`;

  const [title, setTitle] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [startsAt, setStartsAt] = useState(defaultMonthStart);
  const [endsAt, setEndsAt] = useState(defaultMonthEnd);
  const [subDeadline, setSubDeadline] = useState(defaultMonthEnd);
  const [revDeadline, setRevDeadline] = useState(defaultMonthEnd);
  const [eligibilityMode, setEligibilityMode] = useState<'open_all' | 'enrolled_only'>('open_all');
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const effectiveCode = customCode.trim() || slugCode(title, 'CMP_2026');

  return (
    <form action={action} className="space-y-5">
      <ActionBanner state={state} />
      <input type="hidden" name="code" value={effectiveCode} />
      {!advancedOpen ? (
        <input type="hidden" name="reviewDeadlineAt" value={revDeadline || endsAt} />
      ) : null}
      {!advancedOpen ? (
        <input type="hidden" name="eligibilityMode" value={eligibilityMode} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="cmp-title">Nama Kompetisi</Label>
          <Input
            id="cmp-title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            minLength={3}
            placeholder="Contoh: Kompetisi Kuartal I Area 3 2027"
            required
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="cmp-desc">Deskripsi &amp; Panduan Singkat Peserta</Label>
          <Textarea
            id="cmp-desc"
            name="description"
            rows={3}
            placeholder="Jelaskan tujuan program, kategori yang dilombakan, dan catatan ketentuan demo."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cmp-startsAt">Tanggal Mulai (WIB)</Label>
          <Input
            id="cmp-startsAt"
            name="startsAt"
            type="date"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cmp-endsAt">Tanggal Berakhir (WIB)</Label>
          <Input
            id="cmp-endsAt"
            name="endsAt"
            type="date"
            value={endsAt}
            onChange={(e) => {
              const nextEnd = e.target.value;
              setEndsAt(nextEnd);
              if (subDeadline > nextEnd) setSubDeadline(nextEnd);
              if (revDeadline < nextEnd) setRevDeadline(nextEnd);
            }}
            required
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="cmp-subDeadline">Batas Akhir Pengajuan Peserta (WIB)</Label>
          <Input
            id="cmp-subDeadline"
            name="submissionDeadlineAt"
            type="date"
            value={subDeadline}
            onChange={(e) => {
              setSubDeadline(e.target.value);
              if (revDeadline < e.target.value) setRevDeadline(e.target.value);
            }}
            required
          />
        </div>
      </div>

      {/* Progressive Disclosure for Advanced Settings */}
      <div className="rounded-xl border border-border bg-elevated/60 p-4">
        <button
          type="button"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-foreground"
        >
          <span>Pengaturan Lanjutan (Batas Review, Kepesertaan &amp; Kode)</span>
          {advancedOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </button>

        {advancedOpen ? (
          <div className="mt-4 grid gap-4 border-t border-border/80 pt-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cmp-revDeadline">Batas Review &amp; Finalisasi (WIB)</Label>
              <Input
                id="cmp-revDeadline"
                name="reviewDeadlineAt"
                type="date"
                value={revDeadline}
                onChange={(e) => setRevDeadline(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cmp-eligibility">Cakupan Peserta Eligible</Label>
              <Select
                id="cmp-eligibility"
                name="eligibilityMode"
                value={eligibilityMode}
                onChange={(e) => setEligibilityMode(e.target.value as 'open_all' | 'enrolled_only')}
              >
                <option value="open_all">Terbuka untuk Semua Karyawan Area 3</option>
                <option value="enrolled_only">Hanya Peserta Terdaftar Khusus</option>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cmp-customCode">Kode Referensi Internal (Opsional)</Label>
              <Input
                id="cmp-customCode"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                placeholder={`Otomatis: ${effectiveCode}`}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Human-Readable Preview Before Creation */}
      <div className="rounded-xl border border-brand-gold/40 bg-accent/25 p-4 text-xs space-y-1.5">
        <p className="font-semibold text-foreground">
          Pratinjau Kompetisi (Akan Disimpan sebagai Draf)
        </p>
        <p className="text-muted-foreground">
          Nama: <strong className="text-foreground">{title.trim() || '—'}</strong> · Periode:{' '}
          <strong className="text-foreground">
            {startsAt ? formatJakartaDateOnly(`${startsAt}T12:00:00+07:00`) : '—'} s.d.{' '}
            {endsAt ? formatJakartaDateOnly(`${endsAt}T12:00:00+07:00`) : '—'} WIB
          </strong>
        </p>
        <p className="text-muted-foreground">
          Batas klaim:{' '}
          <strong className="text-foreground">
            {subDeadline
              ? `${formatJakartaDateOnly(`${subDeadline}T12:00:00+07:00`)}, 23.59 WIB`
              : '—'}
          </strong>{' '}
          · Kepesertaan:{' '}
          <strong className="text-foreground">{formatEligibilityModeLabel(eligibilityMode)}</strong>
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Menyimpan...' : 'Simpan sebagai Draf'}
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

  if (campaign.status !== 'draft') {
    return (
      <p className="mt-2.5 text-xs text-muted-foreground">
        Pengaturan inti dikunci secara otomatis karena kompetisi tidak lagi berstatus Draf.
      </p>
    );
  }

  return (
    <div className="mt-3 border-t border-border/80 pt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="text-xs font-semibold text-primary underline-offset-4 hover:underline dark:text-brand-gold"
      >
        {open ? 'Tutup Editor Draf' : 'Ubah Detail Draf'}
      </button>

      {open ? (
        <form
          action={action}
          className="mt-3 grid gap-3 rounded-xl border border-border bg-elevated/60 p-4 sm:grid-cols-2"
        >
          <input type="hidden" name="campaignId" value={campaign.id} />
          <div className="sm:col-span-2">
            <ActionBanner state={state} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`edit-title-${campaign.id}`}>Nama Kompetisi</Label>
            <Input
              id={`edit-title-${campaign.id}`}
              name="title"
              defaultValue={campaign.title}
              required
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`edit-desc-${campaign.id}`}>Deskripsi</Label>
            <Textarea
              id={`edit-desc-${campaign.id}`}
              name="description"
              defaultValue={campaign.description}
              rows={2}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-start-${campaign.id}`}>Mulai (WIB)</Label>
            <Input
              id={`edit-start-${campaign.id}`}
              name="startsAt"
              type="date"
              defaultValue={toJakartaDateInputValue(campaign.starts_at)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-end-${campaign.id}`}>Selesai (WIB)</Label>
            <Input
              id={`edit-end-${campaign.id}`}
              name="endsAt"
              type="date"
              defaultValue={toJakartaDateInputValue(campaign.ends_at)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-sub-${campaign.id}`}>Batas Pengajuan (WIB)</Label>
            <Input
              id={`edit-sub-${campaign.id}`}
              name="submissionDeadlineAt"
              type="date"
              defaultValue={toJakartaDateInputValue(campaign.submission_deadline_at)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`edit-rev-${campaign.id}`}>Batas Review (WIB)</Label>
            <Input
              id={`edit-rev-${campaign.id}`}
              name="reviewDeadlineAt"
              type="date"
              defaultValue={toJakartaDateInputValue(
                campaign.review_deadline_at ?? campaign.ends_at,
              )}
              required
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor={`edit-elig-${campaign.id}`}>Cakupan Kepesertaan</Label>
            <Select
              id={`edit-elig-${campaign.id}`}
              name="eligibilityMode"
              defaultValue={campaign.eligibility_mode}
            >
              <option value="open_all">Terbuka untuk Semua Karyawan Area 3</option>
              <option value="enrolled_only">Hanya Peserta Terdaftar Khusus</option>
            </Select>
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? 'Menyimpan...' : 'Simpan Perubahan Draf'}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

export function CampaignPreviewAndStatusControls({
  campaign,
  activitySummary,
}: {
  campaign: CampaignAdminRow;
  activitySummary: Array<{ name: string; categoryName: string; ruleSummary: string }>;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    async (prev, formData) => {
      try {
        return await updateCampaignStatusAction(prev, formData);
      } finally {
        setConfirmStatus(null);
      }
    },
    { ok: true },
  );
  const [confirmStatus, setConfirmStatus] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const statusInputRef = useRef<HTMLInputElement>(null);

  const options =
    campaign.status === 'draft'
      ? ['active', 'archived']
      : campaign.status === 'active'
        ? ['paused', 'closed', 'finalized']
        : campaign.status === 'paused'
          ? ['active', 'closed']
          : campaign.status === 'closed'
            ? ['finalized', 'archived']
            : campaign.status === 'finalized'
              ? ['archived']
              : [];

  function handleOptionClick(option: string) {
    if (['active', 'closed', 'finalized', 'archived'].includes(option)) {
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
        <input type="hidden" name="campaignId" value={campaign.id} />
        <input ref={statusInputRef} type="hidden" name="status" value="" />
        {state.error ? (
          <span className="basis-full text-xs text-destructive" role="alert">
            {state.error}
          </span>
        ) : null}
        {state.ok && state.message ? (
          <span className="basis-full text-xs text-success" role="status">
            {state.message}
          </span>
        ) : null}

        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" variant="outline" size="sm">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pratinjau</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Pratinjau Ringkasan Kompetisi</DialogTitle>
              <DialogDescription>
                Tinjau informasi yang akan dilihat oleh peserta sebelum mengubah status kompetisi.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">{campaign.title}</p>
                <StatusBadge status={campaign.status} />
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                {campaign.description || 'Belum ada deskripsi kompetisi.'}
              </p>
              <div className="grid gap-2 rounded-lg border border-border bg-elevated p-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">Periode:</span>{' '}
                  <strong>
                    {formatJakartaDateOnly(campaign.starts_at)} –{' '}
                    {formatJakartaDateOnly(campaign.ends_at)}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Kepesertaan:</span>{' '}
                  <strong>{formatEligibilityModeLabel(campaign.eligibility_mode)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Batas klaim:</span>{' '}
                  <strong>{formatJakartaDateTime(campaign.submission_deadline_at)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Batas review:</span>{' '}
                  <strong>
                    {campaign.review_deadline_at
                      ? formatJakartaDateTime(campaign.review_deadline_at)
                      : 'Mengikuti akhir periode'}
                  </strong>
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-foreground">
                  Aktivitas &amp; Aturan Terdaftar ({activitySummary.length})
                </p>
                {activitySummary.length > 0 ? (
                  <ul className="space-y-1.5 text-xs">
                    {activitySummary.map((act) => (
                      <li
                        key={`${act.categoryName}-${act.name}`}
                        className="rounded-md border border-border bg-card px-3 py-2"
                      >
                        <span className="font-medium text-foreground">{act.name}</span> ·{' '}
                        <span className="text-muted-foreground">{act.categoryName}</span> —{' '}
                        <span className="text-foreground">{act.ruleSummary}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Belum ada aktivitas terdaftar untuk kompetisi ini. Tambahkan aktivitas terlebih
                    dahulu agar peserta dapat mengajukan pencapaian.
                  </p>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {options.map((option) => (
          <Button
            key={option}
            type="button"
            size="sm"
            variant={option === 'active' || option === 'finalized' ? 'default' : 'outline'}
            disabled={pending}
            onClick={() => handleOptionClick(option)}
          >
            {option === 'active'
              ? 'Aktifkan'
              : option === 'paused'
                ? 'Jeda'
                : option === 'closed'
                  ? 'Tutup Klaim'
                  : option === 'finalized'
                    ? 'Finalisasi'
                    : 'Arsipkan'}
          </Button>
        ))}
      </form>

      {confirmStatus ? (
        <ConfirmDialog
          open
          title={
            confirmStatus === 'active'
              ? 'Aktifkan kompetisi sekarang?'
              : confirmStatus === 'finalized'
                ? 'Finalisasi kompetisi dan bekukan peringkat?'
                : confirmStatus === 'archived'
                  ? 'Arsipkan kompetisi ini?'
                  : 'Tutup periode pengajuan?'
          }
          description={
            confirmStatus === 'active'
              ? activitySummary.length === 0
                ? 'PERHATIAN: Kompetisi ini belum memiliki aktivitas terdaftar. Peserta belum dapat mengajukan klaim sampai Anda menambahkan aktivitas. Yakin ingin mengaktifkan sekarang?'
                : 'Peserta yang memenuhi syarat akan langsung melihat kompetisi ini pada Beranda dan dapat mengirim klaim. Pengaturan dasar tidak dapat diubah setelah aktif.'
              : confirmStatus === 'finalized'
                ? 'Peringkat Master, Wilayah, dan Kategori akan dibekukan sebagai arsip hasil final resmi. Status difinalisasi tidak dapat dikembalikan.'
                : confirmStatus === 'archived'
                  ? 'Kompetisi yang diarsipkan bersifat final dan hanya untuk referensi.'
                  : 'Peserta tidak dapat mengirim klaim baru setelah pengajuan ditutup.'
          }
          confirmLabel="Ya, Lanjutkan"
          destructive={confirmStatus === 'archived'}
          pending={pending}
          onCancel={() => {
            if (!pending) setConfirmStatus(null);
          }}
          onConfirm={() => {
            if (statusInputRef.current) {
              statusInputRef.current.value = confirmStatus;
            }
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
          <Input id="cat-code" name="code" placeholder="INNOVATION_SPRINT" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cat-name">Nama Kategori</Label>
          <Input id="cat-name" name="name" placeholder="Innovation Sprint" required />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cat-desc">Deskripsi</Label>
        <Input
          id="cat-desc"
          name="description"
          placeholder="Kategori aktivitas tambahan yang dapat diajukan peserta"
        />
      </div>
      <Button type="submit" variant="outline" className="w-full" disabled={pending}>
        {pending ? 'Menyimpan...' : 'Tambah Kategori Baru'}
      </Button>
    </form>
  );
}

export function CreateActivityRuleForm({
  campaigns,
  categories,
}: {
  campaigns: Array<{ id: string; title: string; status: string }>;
  categories: Array<{ id: string; name: string; code?: string; is_submittable?: boolean }>;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    createActivityWithRuleAction,
    { ok: true },
  );
  const configurableCampaigns = campaigns.filter(
    (c) => !['finalized', 'archived'].includes(c.status),
  );
  const submittableCategories = categories.filter((c) => c.is_submittable !== false);

  const [campaignId, setCampaignId] = useState(configurableCampaigns[0]?.id ?? '');
  const [categoryId, setCategoryId] = useState(submittableCategories[0]?.id ?? '');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [ruleType, setRuleType] = useState<
    'fixed' | 'points_per_quantity' | 'threshold' | 'milestone' | 'authorized_bonus'
  >('fixed');
  const [roundingMode, setRoundingMode] = useState<'nearest_integer' | 'floor' | 'ceiling'>(
    'nearest_integer',
  );
  const [basePoints, setBasePoints] = useState(50);
  const [maxPoints, setMaxPoints] = useState(50);
  const [pointsPerUnit, setPointsPerUnit] = useState(10);
  const [maxClaimQuantity, setMaxClaimQuantity] = useState('');
  const [claimFrequencyLimit, setClaimFrequencyLimit] = useState('');
  const [maxSubmissionsPerUser, setMaxSubmissionsPerUser] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [requiresAttachment, setRequiresAttachment] = useState(false);
  const [milestones, setMilestones] = useState<MilestoneTier[]>([
    { threshold: 3, points: 50 },
    { threshold: 5, points: 100 },
  ]);
  const [sampleQuantity, setSampleQuantity] = useState('5');
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const effectiveCode = customCode.trim() || slugCode(name, 'ACT_DEMO');
  const effectiveRuleName =
    ruleName.trim() || (name.trim() ? `Aturan ${name.trim()}` : 'Aturan Demo v1');

  function applyTemplate(tpl: DemoTemplate) {
    const matchedCategory = submittableCategories.find((c) =>
      `${c.code ?? ''} ${c.name}`.toUpperCase().includes(tpl.categoryKeyword),
    );
    if (matchedCategory) setCategoryId(matchedCategory.id);
    setName(tpl.name);
    setDescription(tpl.description);
    setRuleName(tpl.ruleName);
    setRuleType(tpl.ruleType);
    setBasePoints(tpl.basePoints);
    setMaxPoints(tpl.maxPoints);
    setPointsPerUnit(tpl.pointsPerUnit);
    setMaxClaimQuantity(tpl.maxClaimQuantity);
    setMilestones(tpl.milestones.length ? tpl.milestones : [{ threshold: 3, points: 50 }]);
    setRequiresAttachment(tpl.requiresAttachment);
  }

  const simulated = computeEstimatedPoints(
    {
      base_points: basePoints,
      max_points: maxPoints,
      scoring_mode: ruleType === 'fixed' ? 'fixed' : 'manual_bounded',
      rule_type: ruleType,
      rounding_mode: roundingMode,
      max_claim_quantity: maxClaimQuantity ? Number(maxClaimQuantity) : null,
      rule_config: {
        points_per_unit: pointsPerUnit,
        milestones,
      },
    },
    Number(sampleQuantity) || 0,
  );

  return (
    <form action={action} className="space-y-5">
      <ActionBanner state={state} />
      <input type="hidden" name="code" value={effectiveCode} />
      <input type="hidden" name="ruleName" value={effectiveRuleName} />
      <input type="hidden" name="roundingMode" value={roundingMode} />
      <input type="hidden" name="requiresAttachment" value={String(requiresAttachment)} />
      <input
        type="hidden"
        name="milestonesJson"
        value={JSON.stringify(milestones.filter((m) => m.threshold > 0 && m.points > 0))}
      />
      {!advancedOpen ? (
        <input type="hidden" name="maxClaimQuantity" value={maxClaimQuantity} />
      ) : null}
      {!advancedOpen ? (
        <input type="hidden" name="claimFrequencyLimit" value={claimFrequencyLimit} />
      ) : null}
      {!advancedOpen ? (
        <input type="hidden" name="maxSubmissionsPerUser" value={maxSubmissionsPerUser} />
      ) : null}

      {/* Safe Demo Templates */}
      <div className="space-y-2 rounded-xl border border-border bg-elevated/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
            <span>Isi Cepat dari Template Demo (Bukan Kebijakan Resmi)</span>
          </p>
          <Badge variant="gold">Contoh Demo</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMO_TEMPLATES.map((tpl) => (
            <Button
              key={tpl.key}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applyTemplate(tpl)}
            >
              {tpl.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Essential Activity Fields */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="act-campaignId">Kompetisi Target</Label>
          <Select
            id="act-campaignId"
            name="campaignId"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            required
          >
            <option value="">Pilih kompetisi</option>
            {configurableCampaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="act-categoryId">Kategori Pencapaian</Label>
          <Select
            id="act-categoryId"
            name="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
          >
            <option value="">Pilih kategori</option>
            {submittableCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="act-name">Nama Aktivitas untuk Peserta</Label>
          <Input
            id="act-name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Kehadiran Townhall / Sprint Rating Q4"
            required
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="act-desc">Instruksi Singkat untuk Peserta</Label>
          <Textarea
            id="act-desc"
            name="description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan bukti atau pencapaian apa yang perlu dicantumkan karyawan."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="act-ruleType">Cara Hitung Poin</Label>
          <Select
            id="act-ruleType"
            name="ruleType"
            value={ruleType}
            onChange={(e) => {
              const nextRuleType = e.target.value as
                'fixed' | 'points_per_quantity' | 'threshold' | 'milestone' | 'authorized_bonus';
              setRuleType(nextRuleType);
              if (nextRuleType === 'fixed') {
                setMaxPoints(basePoints);
                setMaxClaimQuantity('');
              } else if (
                nextRuleType !== 'threshold' &&
                nextRuleType !== 'milestone' &&
                maxClaimQuantity === '10'
              ) {
                setMaxClaimQuantity('');
              } else if (maxClaimQuantity === '1') {
                setMaxClaimQuantity('');
              }
            }}
          >
            <option value="fixed">Poin Tetap per Pengajuan</option>
            <option value="points_per_quantity">Poin per Jumlah / Kuantitas</option>
            <option value="threshold">Target Bertingkat (Threshold)</option>
            <option value="milestone">Pencapaian Milestone</option>
            <option value="authorized_bonus">Bonus Khusus Terotorisasi</option>
          </Select>
        </div>

        <div className={ruleType === 'fixed' ? 'space-y-1.5' : 'grid grid-cols-2 gap-3'}>
          <div className="space-y-1.5">
            <Label htmlFor="act-basePoints">
              {ruleType === 'fixed' ? 'Poin Tetap per Klaim' : 'Poin Dasar'}
            </Label>
            <Input
              id="act-basePoints"
              name="basePoints"
              type="number"
              min="0"
              value={basePoints}
              onChange={(e) => {
                const nextBase = Number(e.target.value) || 0;
                setBasePoints(nextBase);
                if (ruleType === 'fixed' || maxPoints < nextBase) setMaxPoints(nextBase);
              }}
              required
            />
          </div>
          {ruleType === 'fixed' ? (
            <input type="hidden" name="maxPoints" value={basePoints} />
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="act-maxPoints">Poin Maksimal</Label>
              <Input
                id="act-maxPoints"
                name="maxPoints"
                type="number"
                min={basePoints}
                value={maxPoints}
                onChange={(e) => setMaxPoints(Number(e.target.value) || 0)}
                required
              />
            </div>
          )}
        </div>

        <label className="flex min-h-10 items-center gap-2 text-xs text-foreground sm:col-span-2 cursor-pointer">
          <input
            type="checkbox"
            checked={requiresAttachment}
            onChange={(e) => setRequiresAttachment(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          <span>Wajibkan peserta mengisi referensi bukti saat mengajukan aktivitas ini</span>
        </label>

        {ruleType === 'points_per_quantity' ? (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="act-pointsPerUnit">Poin per 1 Unit Kuantitas</Label>
            <Input
              id="act-pointsPerUnit"
              name="pointsPerUnit"
              type="number"
              min="0.01"
              step="any"
              value={pointsPerUnit}
              onChange={(e) => setPointsPerUnit(Number(e.target.value) || 0)}
              required
            />
          </div>
        ) : null}

        {ruleType === 'threshold' || ruleType === 'milestone' ? (
          <div className="space-y-2.5 rounded-xl border border-border bg-elevated/60 p-4 sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">
                Tingkatan Target &amp; Poin ({formatRuleTypeLabel(ruleType)})
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setMilestones((prev) => [
                    ...prev,
                    {
                      threshold: (prev[prev.length - 1]?.threshold ?? 0) + 2,
                      points: maxPoints || 100,
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Tingkat</span>
              </Button>
            </div>
            <div className="space-y-2">
              {milestones.map((tier, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <div className="space-y-1">
                    <Label
                      htmlFor={`act-tier-threshold-${idx}`}
                      className="text-[11px] text-muted-foreground"
                    >
                      Minimal Kuantitas
                    </Label>
                    <Input
                      id={`act-tier-threshold-${idx}`}
                      type="number"
                      min="0.01"
                      step="any"
                      value={tier.threshold}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, threshold: Number(e.target.value) || 0 } : item,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor={`act-tier-points-${idx}`}
                      className="text-[11px] text-muted-foreground"
                    >
                      Poin Diterima
                    </Label>
                    <Input
                      id={`act-tier-points-${idx}`}
                      type="number"
                      min="1"
                      value={tier.points}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, points: Number(e.target.value) || 0 } : item,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={milestones.length <= 1}
                    onClick={() => setMilestones((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Hapus tingkat"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Advanced Scoring & Limits Disclosure */}
      <div className="rounded-xl border border-border bg-elevated/60 p-4">
        <button
          type="button"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-foreground"
        >
          <span>Pengaturan Lanjutan (Batas Klaim, Frekuensi, Pembulatan &amp; Kode)</span>
          {advancedOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </button>

        {advancedOpen ? (
          <div className="mt-4 grid gap-3 border-t border-border/80 pt-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="act-maxQty">Maks. Kuantitas per Klaim</Label>
              <Input
                id="act-maxQty"
                name="maxClaimQuantity"
                type="number"
                min="1"
                value={maxClaimQuantity}
                onChange={(e) => setMaxClaimQuantity(e.target.value)}
                placeholder="Kosong = tanpa batas"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="act-maxSub">Maks. Pengajuan per Peserta</Label>
              <Input
                id="act-maxSub"
                name="maxSubmissionsPerUser"
                type="number"
                min="1"
                value={maxSubmissionsPerUser}
                onChange={(e) => setMaxSubmissionsPerUser(e.target.value)}
                placeholder="Kosong = tanpa batas"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="act-freqLimit">Batas Frekuensi Klaim Aturan Ini</Label>
              <Input
                id="act-freqLimit"
                name="claimFrequencyLimit"
                type="number"
                min="1"
                value={claimFrequencyLimit}
                onChange={(e) => setClaimFrequencyLimit(e.target.value)}
                placeholder="Opsional"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="act-rounding">Aturan Pembulatan</Label>
              <Select
                id="act-rounding"
                value={roundingMode}
                onChange={(e) =>
                  setRoundingMode(e.target.value as 'nearest_integer' | 'floor' | 'ceiling')
                }
              >
                <option value="nearest_integer">Bulatkan Terdekat</option>
                <option value="floor">Bulatkan ke Bawah</option>
                <option value="ceiling">Bulatkan ke Atas</option>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="act-ruleName">Nama Aturan (v1)</Label>
              <Input
                id="act-ruleName"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder={`Otomatis: ${effectiveRuleName}`}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="act-customCode">Kode Aktivitas Internal</Label>
              <Input
                id="act-customCode"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                placeholder={`Otomatis: ${effectiveCode}`}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Live Simulator Preview */}
      <div className="rounded-xl border border-brand-gold/40 bg-accent/25 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">Simulasi Hasil Poin</p>
          <span className="text-[11px] text-muted-foreground">
            {formatRuleTypeLabel(ruleType)} · {formatRoundingLabel(roundingMode)}
          </span>
        </div>
        {ruleType !== 'fixed' ? (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-muted-foreground">Jika peserta memasukkan kuantitas:</span>
            <Input
              type="number"
              min="0"
              step="1"
              value={sampleQuantity}
              onChange={(e) => setSampleQuantity(e.target.value)}
              className="h-8 w-24"
              aria-label="Contoh kuantitas simulasi"
            />
            <span className="font-semibold text-foreground">
              → Estimasi hasil:{' '}
              <strong className="text-success tabular-nums">{simulated.points} poin</strong>
            </span>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Setiap pengajuan yang disetujui menghasilkan tetap{' '}
            <strong className="text-success tabular-nums">{basePoints} poin</strong>.
          </p>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending || configurableCampaigns.length === 0}>
          {pending ? 'Menyimpan...' : 'Simpan Aktivitas & Aturan Poin'}
        </Button>
      </div>
    </form>
  );
}

export function ActivityRuleRowActions({
  activityId,
  activityName,
  isActive,
  campaignStatus,
  latestRule,
}: {
  activityId: string;
  activityName: string;
  isActive: boolean;
  campaignStatus?: string;
  latestRule?: {
    version: number;
    rule_name: string;
    rule_type: string | null;
    rounding_mode: string | null;
    base_points: number;
    max_points: number;
    max_claim_quantity: number | null;
    claim_frequency_limit?: number | null;
    rule_config?: Record<string, unknown> | null;
  };
}) {
  const [toggleState, toggleAction, togglePending] = useActionState<
    GovernanceActionState,
    FormData
  >(toggleActivityActiveAction, { ok: true });
  const [verState, verAction, verPending] = useActionState<GovernanceActionState, FormData>(
    createPointRuleVersionAction,
    { ok: true },
  );
  const [ruleType, setRuleType] = useState<string>(latestRule?.rule_type ?? 'fixed');
  const [basePoints, setBasePoints] = useState(latestRule?.base_points ?? 50);
  const [maxPoints, setMaxPoints] = useState(latestRule?.max_points ?? 100);
  const [maxClaimQuantity, setMaxClaimQuantity] = useState(
    latestRule?.max_claim_quantity ? String(latestRule.max_claim_quantity) : '',
  );
  const [claimFrequencyLimit, setClaimFrequencyLimit] = useState(
    latestRule?.claim_frequency_limit ? String(latestRule.claim_frequency_limit) : '',
  );
  const [verMilestones, setVerMilestones] = useState<MilestoneTier[]>(() => {
    const raw = latestRule?.rule_config?.milestones;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((item) => ({
        threshold: Number((item as { threshold?: unknown }).threshold ?? 1),
        points: Number((item as { points?: unknown }).points ?? 50),
      }));
    }
    return [
      { threshold: 3, points: latestRule?.base_points ?? 50 },
      { threshold: 5, points: latestRule?.max_points ?? 100 },
    ];
  });
  const isLockedCampaign = ['finalized', 'archived'].includes(campaignStatus ?? '');

  if (isLockedCampaign) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={toggleAction}>
        <input type="hidden" name="activityId" value={activityId} />
        <input type="hidden" name="isActive" value={isActive ? 'false' : 'true'} />
        <Button type="submit" size="sm" variant="outline" disabled={togglePending}>
          {isActive ? 'Jeda Aktivitas' : 'Aktifkan'}
        </Button>
      </form>

      <Dialog>
        <DialogTrigger asChild>
          <Button type="button" size="sm" variant="outline">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Versi Aturan Baru (v{(latestRule?.version ?? 0) + 1})</span>
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terbitkan Versi Aturan Poin Baru</DialogTitle>
            <DialogDescription>
              Untuk aktivitas <strong>{activityName}</strong>. Pengajuan yang sudah disetujui tetap
              mempertahankan poin historis versinya.
            </DialogDescription>
          </DialogHeader>
          <form action={verAction} className="space-y-3">
            <input type="hidden" name="activityId" value={activityId} />
            <input
              type="hidden"
              name="milestonesJson"
              value={JSON.stringify(verMilestones.filter((m) => m.threshold > 0 && m.points > 0))}
            />
            <ActionBanner state={verState} />
            <div className="space-y-1">
              <Label htmlFor={`ver-name-${activityId}`}>Nama Aturan Baru</Label>
              <Input
                id={`ver-name-${activityId}`}
                name="ruleName"
                defaultValue={`${activityName} v${(latestRule?.version ?? 0) + 1}`}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`ver-type-${activityId}`}>Tipe Aturan</Label>
                <Select
                  id={`ver-type-${activityId}`}
                  name="ruleType"
                  value={ruleType}
                  onChange={(e) => setRuleType(e.target.value)}
                >
                  <option value="fixed">Poin Tetap per Pengajuan</option>
                  <option value="points_per_quantity">Poin per Kuantitas</option>
                  <option value="threshold">Target Bertingkat (Threshold)</option>
                  <option value="milestone">Pencapaian Milestone</option>
                  <option value="authorized_bonus">Bonus Khusus Terotorisasi</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`ver-round-${activityId}`}>Pembulatan</Label>
                <Select
                  id={`ver-round-${activityId}`}
                  name="roundingMode"
                  defaultValue={latestRule?.rounding_mode ?? 'nearest_integer'}
                >
                  <option value="nearest_integer">Bulatkan Terdekat</option>
                  <option value="floor">Bulatkan ke Bawah</option>
                  <option value="ceiling">Bulatkan ke Atas</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`ver-base-${activityId}`}>Poin Dasar</Label>
                <Input
                  id={`ver-base-${activityId}`}
                  name="basePoints"
                  type="number"
                  min="0"
                  value={basePoints}
                  onChange={(e) => {
                    const nextBase = Number(e.target.value) || 0;
                    setBasePoints(nextBase);
                    if (maxPoints < nextBase) setMaxPoints(nextBase);
                  }}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`ver-max-${activityId}`}>Poin Maksimal</Label>
                <Input
                  id={`ver-max-${activityId}`}
                  name="maxPoints"
                  type="number"
                  min={basePoints}
                  value={maxPoints}
                  onChange={(e) => setMaxPoints(Number(e.target.value) || 0)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`ver-maxqty-${activityId}`}>Maks. Kuantitas Klaim</Label>
                <Input
                  id={`ver-maxqty-${activityId}`}
                  name="maxClaimQuantity"
                  type="number"
                  min="1"
                  value={maxClaimQuantity}
                  onChange={(e) => setMaxClaimQuantity(e.target.value)}
                  placeholder="Tanpa batas"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`ver-freq-${activityId}`}>Batas Frekuensi Klaim</Label>
                <Input
                  id={`ver-freq-${activityId}`}
                  name="claimFrequencyLimit"
                  type="number"
                  min="1"
                  value={claimFrequencyLimit}
                  onChange={(e) => setClaimFrequencyLimit(e.target.value)}
                  placeholder="Tanpa batas"
                />
              </div>
            </div>
            {ruleType === 'points_per_quantity' ? (
              <div className="space-y-1">
                <Label htmlFor={`ver-ppu-${activityId}`}>Poin per Unit</Label>
                <Input
                  id={`ver-ppu-${activityId}`}
                  name="pointsPerUnit"
                  type="number"
                  min="0.01"
                  step="any"
                  defaultValue={Number(latestRule?.rule_config?.points_per_unit ?? 10)}
                  required
                />
              </div>
            ) : null}
            {ruleType === 'threshold' || ruleType === 'milestone' ? (
              <div className="space-y-2 rounded-lg border border-border bg-elevated/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">Tingkatan Poin</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setVerMilestones((prev) => [
                        ...prev,
                        {
                          threshold: (prev[prev.length - 1]?.threshold ?? 0) + 2,
                          points: maxPoints || 100,
                        },
                      ])
                    }
                  >
                    Tambah Tingkat
                  </Button>
                </div>
                {verMilestones.map((tier, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                    <div className="space-y-1">
                      <Label htmlFor={`ver-tier-th-${activityId}-${idx}`} className="text-[11px]">
                        Minimal Kuantitas
                      </Label>
                      <Input
                        id={`ver-tier-th-${activityId}-${idx}`}
                        type="number"
                        min="0.01"
                        step="any"
                        value={tier.threshold}
                        onChange={(e) =>
                          setVerMilestones((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, threshold: Number(e.target.value) || 0 }
                                : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`ver-tier-pt-${activityId}-${idx}`} className="text-[11px]">
                        Poin
                      </Label>
                      <Input
                        id={`ver-tier-pt-${activityId}-${idx}`}
                        type="number"
                        min="1"
                        value={tier.points}
                        onChange={(e) =>
                          setVerMilestones((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, points: Number(e.target.value) || 0 } : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={verMilestones.length <= 1}
                      onClick={() => setVerMilestones((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Hapus tingkat"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
            <Button type="submit" className="w-full" disabled={verPending}>
              {verPending ? 'Menyimpan...' : `Terbitkan Versi v${(latestRule?.version ?? 0) + 1}`}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {toggleState.error ? (
        <span className="text-xs text-destructive">{toggleState.error}</span>
      ) : null}
    </div>
  );
}

export function EnrollParticipantForm({
  campaigns,
  profiles,
}: {
  campaigns: Array<{ id: string; title: string; status?: string }>;
  profiles: Array<{ id: string; full_name: string; employee_code: string }>;
}) {
  const [state, action, pending] = useActionState<GovernanceActionState, FormData>(
    enrollCampaignParticipantAction,
    { ok: true },
  );
  const configurable = campaigns.filter((c) => !['finalized', 'archived'].includes(c.status ?? ''));

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <div className="sm:col-span-3">
        <ActionBanner state={state} />
      </div>
      <Select name="campaignId" aria-label="Pilih kompetisi" required>
        <option value="">Pilih kompetisi</option>
        {configurable.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
      </Select>
      <Select name="userId" aria-label="Pilih peserta" required>
        <option value="">Pilih peserta</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.full_name} ({p.employee_code})
          </option>
        ))}
      </Select>
      <div className="flex gap-2">
        <Select name="eligibilityStatus" aria-label="Status kelayakan" className="flex-1">
          <option value="eligible">Memenuhi Syarat</option>
          <option value="ineligible">Tidak Memenuhi Syarat</option>
          <option value="withdrawn">Mengundurkan Diri</option>
        </Select>
        <Button type="submit" className="shrink-0" disabled={pending || configurable.length === 0}>
          {pending ? '...' : 'Simpan'}
        </Button>
      </div>
    </form>
  );
}
