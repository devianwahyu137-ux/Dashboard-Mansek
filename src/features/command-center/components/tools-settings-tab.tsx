'use client';

import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileJson,
  Maximize2,
  Minimize2,
  Moon,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useState, useSyncExternalStore, useTransition } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import {
  assignCcPermissionAction,
  commitLegacyImportAction,
  deleteWorkspacePreferenceAction,
  previewLegacyImportAction,
  saveWorkspacePreferenceAction,
} from '@/features/command-center/actions';
import type { MatrixFilterState } from '@/features/command-center/components/matrix-tab';
import type { LegacyImportPreviewResult } from '@/features/command-center/import';
import type {
  CcAdminDirectoryData,
  CcWorkspacePreferenceRow,
} from '@/features/command-center/server';
import type { CcAccessLevel } from '@/lib/auth/rbac';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

const GUIDEBOOK_CHAPTERS = [
  {
    id: 'overview',
    title: '1. Alur Kerja & Hak Akses Command Center',
    points: [
      'Command Center memantau eksekusi operasional Area 3 dan KPI 3 wilayah dalam satu platform terintegrasi dengan Gamifikasi.',
      'Administrator (ADMIN) dapat menambah/mengedit/mengarsipkan kegiatan, mengatur urutan prioritas, mengatur target Margin, mengimpor JSON, dan menugaskan PIC wilayah.',
      'PIC Wilayah dapat memperbarui status cakupan dan KPI aktual sesuai wilayah izinnya, mencatat snapshot KPI, serta mengarsipkan agenda Radar.',
      'Management & Reviewer tanpa izin PIC memiliki akses pantau & cetak/ekspor (baca-saja untuk Management murni).',
    ],
  },
  {
    id: 'matrix',
    title: '2. Mission Control Matrix & 6 Status Operasional',
    points: [
      'Status tersedia: N/A (belum berlaku), Open (berjalan), Menunggu (butuh verifikasi), Revisi (perlu perbaikan), Disetujui, dan Historis Done.',
      'Jika status Menunggu diajukan oleh pengguna A, persetujuan ke Disetujui wajib dilakukan oleh pengguna/Admin lain (anti self-approval).',
      'Perubahan status/program dilindungi versi (CONFLICT_VERSION); jika rekan mengubah item yang sama lebih dulu, sistem menolak timpa diam-diam dan meminta muat ulang.',
      'Mode Urut Prioritas mendukung seret baris di desktop maupun tombol panah Atas/Bawah yang ramah perangkat sentuh dan keyboard.',
    ],
  },
  {
    id: 'kpi',
    title: '3. Rumus 4 KPI & Executive Scorecard',
    points: [
      'Pre Eligible Margin menggunakan rasio total aktual Area 3 dibagi total target ketiga wilayah (sum aktual / sum target × 100%).',
      'Mass to Pareto, Dormant Activation, dan DayTrade dihitung sebagai rata-rata aritmetika tanpa bobot dari 3 wilayah.',
      'Executive Scorecard mengukur persentase cakupan yang tuntas (Disetujui / Historis Done terhadap seluruh cakupan non-N/A) dan tidak terhubung ke catatan poin Gamifikasi.',
    ],
  },
  {
    id: 'radar',
    title: '4. Deadline Radar & Kalender SKB 3 Menteri',
    points: [
      'Semua tanggal dievaluasi pada zona waktu Asia/Jakarta (WIB).',
      'Kalender menandai Hari Libur Nasional & Cuti Bersama resmi 2026–2027 beserta jadwal berulang (harian/mingguan/bulanan) dan pengingat H-n.',
      'Item dengan seluruh cakupan aktif selesai dan minimal satu Historis Done otomatis dirapikan dari Radar aktif tanpa menghapus datanya di Matriks.',
    ],
  },
];

export function CommandCenterGuidebookPanel() {
  const [activeChapter, setActiveChapter] = useState(GUIDEBOOK_CHAPTERS[0]!.id);
  const current = GUIDEBOOK_CHAPTERS.find((c) => c.id === activeChapter) ?? GUIDEBOOK_CHAPTERS[0]!;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {GUIDEBOOK_CHAPTERS.map((chap) => (
          <button
            key={chap.id}
            type="button"
            onClick={() => setActiveChapter(chap.id)}
            className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              chap.id === current.id
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            {chap.title}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-elevated/60 p-4">
        <h4 className="text-sm font-semibold text-foreground">{current.title}</h4>
        <ul className="mt-2.5 space-y-2 text-xs leading-5 text-muted-foreground">
          {current.points.map((pt, i) => (
            <li key={i} className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-success"
                aria-hidden="true"
              />
              <span>{pt}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

interface ToolsSettingsTabProps {
  accessLevel: CcAccessLevel;
  canManagePrograms: boolean;
  isManagementOnly: boolean;
  viewerName: string;
  viewerCode: string;
  workspacePreferences: readonly CcWorkspacePreferenceRow[];
  adminDirectory: CcAdminDirectoryData | null;
  matrixFilter: MatrixFilterState;
  presentationMode: 'standard' | 'command';
  showMorMeet: boolean;
  privacyVeil: boolean;
  watermarkEnabled: boolean;
  watermarkOpacity: number;
  onPresentationModeChange: (mode: 'standard' | 'command') => void;
  onToggleMorMeet: (next: boolean) => void;
  onTogglePrivacyVeil: (next: boolean) => void;
  onToggleWatermark: (next: boolean) => void;
  onWatermarkOpacityChange: (next: number) => void;
  onApplyWorkspacePreset: (config: Record<string, unknown>) => void;
  onRefreshData: () => void;
}

export function ToolsSettingsTab({
  accessLevel,
  canManagePrograms,
  isManagementOnly,
  viewerName,
  viewerCode,
  workspacePreferences,
  adminDirectory,
  matrixFilter,
  presentationMode,
  showMorMeet,
  privacyVeil,
  watermarkEnabled,
  watermarkOpacity,
  onPresentationModeChange,
  onToggleMorMeet,
  onTogglePrivacyVeil,
  onToggleWatermark,
  onWatermarkOpacityChange,
  onApplyWorkspacePreset,
  onRefreshData,
}: ToolsSettingsTabProps) {
  const { pushToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [presetName, setPresetName] = useState('');
  const isDarkTheme = useSyncExternalStore(
    (onStoreChange) => {
      if (typeof document === 'undefined') return () => {};
      const observer = new MutationObserver(onStoreChange);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      });
      return () => observer.disconnect();
    },
    () =>
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
    () => false,
  );

  // Admin Legacy JSON Import state
  const [importJson, setImportJson] = useState('');
  const [importPreview, setImportPreview] = useState<LegacyImportPreviewResult | null>(null);

  // Admin PIC Permission state
  const [selectedUserId, setSelectedUserId] = useState(adminDirectory?.users[0]?.id ?? '');
  const [permLevel, setPermLevel] = useState<'pic' | 'viewer'>('pic');
  const [permRegionId, setPermRegionId] = useState<string>(adminDirectory?.regions[0]?.id ?? '');
  const [permAllowArea, setPermAllowArea] = useState(false);
  const [permAllowBuddy, setPermAllowBuddy] = useState(false);
  const [permActive, setPermActive] = useState(true);

  function toggleTheme() {
    const nextDark = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      window.localStorage.setItem('area3-theme', nextDark ? 'dark' : 'light');
      window.dispatchEvent(new Event('area3-theme-change'));
    } catch {
      // Ignore storage failures in restricted contexts.
    }
    pushToast({
      title: `Tema beralih ke ${nextDark ? 'Mode Gelap' : 'Mode Terang'}`,
      tone: 'info',
    });
  }

  function handleSavePreset(e: React.FormEvent) {
    e.preventDefault();
    if (!presetName.trim()) return;
    startTransition(async () => {
      const res = await saveWorkspacePreferenceAction({
        presetType: 'priority_workspace',
        name: presetName.trim(),
        config: {
          matrixFilter,
          presentationMode,
          showMorMeet,
          watermarkEnabled,
          watermarkOpacity,
        },
        isDefault: false,
      });
      if (!res.ok) {
        pushToast({ title: 'Preset gagal disimpan', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: `Preset "${presetName.trim()}" disimpan ke PostgreSQL`, tone: 'success' });
      setPresetName('');
      onRefreshData();
    });
  }

  function handleDeletePreset(presetId: string) {
    startTransition(async () => {
      const res = await deleteWorkspacePreferenceAction(presetId);
      if (!res.ok) {
        pushToast({ title: 'Gagal menghapus preset', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: 'Preset workspace dihapus', tone: 'success' });
      onRefreshData();
    });
  }

  function handlePreviewImport() {
    if (!importJson.trim()) return;
    startTransition(async () => {
      const res = await previewLegacyImportAction(importJson);
      if (!res.preview) {
        pushToast({
          title: 'Pratinjau impor gagal',
          description: res.error,
          tone: 'error',
        });
        return;
      }
      setImportPreview(res.preview);
      pushToast({
        title: `Pratinjau selesai: ${res.preview.readyToCommitItems.length} item siap impor`,
        description: `${res.preview.duplicateCount} duplikat, ${res.preview.errorCount} galat`,
        tone: res.preview.errorCount > 0 ? 'error' : 'info',
      });
    });
  }

  function handleCommitImport() {
    if (!importPreview || importPreview.errorCount > 0) return;
    startTransition(async () => {
      const res = await commitLegacyImportAction(importJson);
      if (!res.ok) {
        pushToast({ title: 'Impor gagal', description: res.error, tone: 'error' });
        return;
      }
      pushToast({
        title: 'Impor berhasil disimpan',
        description: res.message,
        tone: 'success',
      });
      setImportPreview(null);
      setImportJson('');
      onRefreshData();
    });
  }

  function handleAssignPermission(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    startTransition(async () => {
      const res = await assignCcPermissionAction({
        userId: selectedUserId,
        accessLevel: permLevel,
        regionId: permRegionId || null,
        allowAreaScope: permAllowArea,
        allowBuddyScope: permAllowBuddy,
        isActive: permActive,
      });
      if (!res.ok) {
        pushToast({ title: 'Izin PIC gagal diperbarui', description: res.error, tone: 'error' });
        return;
      }
      pushToast({ title: 'Izin Command Center diperbarui', tone: 'success' });
      onRefreshData();
    });
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Display Controls + Collaboration Status */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tampilan, Privasi Layar &amp; Watermark</CardTitle>
            <p className="text-xs text-muted-foreground">
              Kontrol presentasi aman saat Morning Briefing atau berbagi layar tanpa mengubah data.
            </p>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Button
                type="button"
                variant={presentationMode === 'command' ? 'gold' : 'outline'}
                onClick={() =>
                  onPresentationModeChange(presentationMode === 'command' ? 'standard' : 'command')
                }
                className="justify-start"
              >
                {presentationMode === 'command' ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {presentationMode === 'command' ? 'Keluar Command View' : 'Aktifkan Command View'}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={toggleTheme}
                className="justify-start"
              >
                {isDarkTheme ? (
                  <Sun className="h-4 w-4 text-brand-gold" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
                )}
                <span>{isDarkTheme ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}</span>
              </Button>

              <Button
                type="button"
                variant={showMorMeet ? 'secondary' : 'outline'}
                onClick={() => onToggleMorMeet(!showMorMeet)}
                className="justify-start"
              >
                <span>
                  {showMorMeet ? 'Sembunyikan Banner MORMEET' : 'Tampilkan Banner MORMEET'}
                </span>
              </Button>

              <Button
                type="button"
                variant={privacyVeil ? 'destructive' : 'outline'}
                onClick={() => onTogglePrivacyVeil(!privacyVeil)}
                className="justify-start"
              >
                {privacyVeil ? (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{privacyVeil ? 'Matikan Privasi Layar' : 'Aktifkan Privasi Layar'}</span>
              </Button>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-elevated/55 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Watermark Sesi ({viewerName} · {viewerCode})
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Menampilkan tanda air identitas sesi pada tampilan monitoring internal.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={watermarkEnabled ? 'gold' : 'outline'}
                  onClick={() => onToggleWatermark(!watermarkEnabled)}
                >
                  {watermarkEnabled ? 'Watermark: Aktif' : 'Watermark: Nonaktif'}
                </Button>
              </div>
              {watermarkEnabled ? (
                <div className="flex items-center gap-3 pt-1">
                  <Label htmlFor="wm-opacity" className="shrink-0 text-[11px]">
                    Intensitas ({watermarkOpacity}%)
                  </Label>
                  <input
                    id="wm-opacity"
                    type="range"
                    min={5}
                    max={45}
                    value={watermarkOpacity}
                    onChange={(e) => onWatermarkOpacityChange(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-brand-success" aria-hidden="true" />
              <span>Kolaborasi Database &amp; Keamanan Sesi</span>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Seluruh perubahan tersinkronisasi melalui PostgreSQL dengan proteksi konflik versi
              (CONFLICT_VERSION).
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 rounded-xl border border-border bg-elevated/55 p-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">Tingkat Akses Anda:</span>
                <p className="mt-0.5 font-semibold text-foreground">
                  {accessLevel === 'manager'
                    ? 'Administrator (Manajer Operasional)'
                    : accessLevel === 'pic'
                      ? 'PIC Operasional Terbatas'
                      : isManagementOnly
                        ? 'Management (Baca-Saja Ketat)'
                        : 'Viewer Operasional'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Sinkronisasi Lintas Perangkat:</span>
                <p className="mt-0.5 font-semibold text-brand-success">Aktif (PostgreSQL + RLS)</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Muat ulang snapshot terbaru dari server jika ada rekan yang sedang mengedit secara
                bersamaan.
              </span>
              <Button type="button" variant="outline" size="sm" onClick={onRefreshData}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muat Ulang Data</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Workspace Presets (PostgreSQL user_workspace_preferences) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Preset Workspace &amp; Filter Tersimpan ({workspacePreferences.length})
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Simpan kombinasi filter matriks, tampilan Command/Standard View, dan pengaturan
            watermark Anda di database agar tersedia di desktop, iPad, maupun mobile.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSavePreset} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Nama preset baru (contoh: Morning Review Jabar)"
              required
              maxLength={80}
              className="flex-1"
            />
            <Button type="submit" disabled={isPending}>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{isPending ? 'Menyimpan...' : 'Simpan Preset Saat Ini'}</span>
            </Button>
          </form>

          {workspacePreferences.length === 0 ? (
            <EmptyState
              icon={Save}
              title="Belum ada preset workspace tersimpan"
              description="Atur filter pada tab Kegiatan atau tampilan di atas, lalu simpan sebagai preset."
            />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {workspacePreferences.map((pref) => (
                <div
                  key={pref.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-elevated/45 p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-foreground">{pref.name}</p>
                      <Badge variant="outline" className="text-[10px]">
                        {pref.presetType}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Diperbarui: {formatJakartaDateTime(pref.updatedAt)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onApplyWorkspacePreset(pref.config)}
                    >
                      Terapkan
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDeletePreset(pref.id)}
                      aria-label={`Hapus preset ${pref.name}`}
                      className="text-destructive hover:bg-destructive-surface hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Admin Tools: PIC Permissions + Legacy JSON Import */}
      {canManagePrograms && adminDirectory ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Kelola Izin PIC Wilayah Command Center (Admin)</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Berikan atau perbarui hak PIC operasional untuk pengguna aktif. Akun Management
                murni tetap baca-saja sesuai kebijakan.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleAssignPermission} className="space-y-3">
                <div>
                  <Label htmlFor="pic-user-select">Pilih Pengguna Aktif</Label>
                  <Select
                    id="pic-user-select"
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="mt-1 text-xs"
                  >
                    {adminDirectory.users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.employeeCode} · {u.roleCodes.join('/') || 'Non-Gamif'})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="pic-level-select">Tingkat Akses CC</Label>
                    <Select
                      id="pic-level-select"
                      value={permLevel}
                      onChange={(e) => setPermLevel(e.target.value as 'pic' | 'viewer')}
                      className="mt-1 text-xs"
                    >
                      <option value="pic">PIC Wilayah (Edit Status &amp; KPI)</option>
                      <option value="viewer">Viewer (Pantau Saja)</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="pic-region-select">Wilayah Cakupan</Label>
                    <Select
                      id="pic-region-select"
                      value={permRegionId}
                      onChange={(e) => setPermRegionId(e.target.value)}
                      className="mt-1 text-xs"
                    >
                      <option value="">Lintas 3 Wilayah Area 3</option>
                      {adminDirectory.regions.map((reg) => (
                        <option key={reg.id} value={reg.id}>
                          {reg.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={permAllowArea}
                      onChange={(e) => setPermAllowArea(e.target.checked)}
                    />
                    <span>Izinkan Scope Area 3</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={permAllowBuddy}
                      onChange={(e) => setPermAllowBuddy(e.target.checked)}
                    />
                    <span>Izinkan Scope Buddy / HO</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={permActive}
                      onChange={(e) => setPermActive(e.target.checked)}
                    />
                    <span>Izin Aktif</span>
                  </label>
                </div>

                <Button type="submit" size="sm" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : 'Simpan Izin PIC'}
                </Button>
              </form>

              <div className="max-h-56 space-y-1.5 overflow-y-auto border-t border-border pt-3 text-xs">
                <p className="font-semibold text-muted-foreground">Daftar Izin Terdaftar:</p>
                {adminDirectory.users
                  .filter((u) => u.ccPermissions.some((p) => p.isActive))
                  .map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-elevated/45 px-2.5 py-2"
                    >
                      <span className="font-semibold text-foreground">{u.fullName}</span>
                      <div className="flex flex-wrap gap-1">
                        {u.ccPermissions
                          .filter((p) => p.isActive)
                          .map((p) => (
                            <Badge key={p.id} variant="navy" className="text-[10px]">
                              {p.accessLevel.toUpperCase()} · {p.regionCode ?? 'Semua Wilayah'}
                            </Badge>
                          ))}
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileJson className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Impor JSON Command Center Tervalidasi (Admin)</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Validasi skema portfolio, deteksi duplikat otomatis, dan commit aman ke PostgreSQL
                (hanya data sintetis atau data sah non-rahasia).
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="legacy-json-input" className="text-xs">
                  Tempel JSON Ekspor / Legacy Command Center
                </Label>
                <input
                  type="file"
                  accept=".json,application/json"
                  aria-label="Muat berkas JSON lokal"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    setImportJson(text);
                    setImportPreview(null);
                  }}
                  className="text-[11px] text-muted-foreground"
                />
              </div>
              <Textarea
                id="legacy-json-input"
                rows={5}
                value={importJson}
                onChange={(e) => {
                  setImportJson(e.target.value);
                  setImportPreview(null);
                }}
                placeholder='{"schema":"area3-collab-pilot-v1","outbox":[],"rows":[["Nama Kegiatan",[0,0,0,null,0],"2026-12-24","Catatan","Next action","hnw"]]}'
                className="font-mono text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!importJson.trim() || isPending}
                  onClick={handlePreviewImport}
                >
                  Pratinjau &amp; Validasi
                </Button>
                {importPreview &&
                importPreview.ok &&
                importPreview.errorCount === 0 &&
                importPreview.readyToCommitItems.length > 0 ? (
                  <Button type="button" size="sm" disabled={isPending} onClick={handleCommitImport}>
                    Komit {importPreview.readyToCommitItems.length} Item ke Database
                  </Button>
                ) : null}
              </div>

              {importPreview ? (
                <div className="space-y-1.5 rounded-lg border border-border bg-elevated/60 p-3 text-xs">
                  <p className="font-semibold text-foreground">
                    Hasil Pratinjau: {importPreview.readyToCommitItems.length} siap impor ·{' '}
                    {importPreview.duplicateCount} duplikat dilewati · {importPreview.errorCount}{' '}
                    galat
                  </p>
                  {importPreview.globalErrors.map((gErr, idx) => (
                    <p key={`g-${idx}`} className="text-destructive">
                      {gErr}
                    </p>
                  ))}
                  {importPreview.rows
                    .filter((r) => r.action === 'error')
                    .slice(0, 4)
                    .map((r, i) => (
                      <p key={i} className="text-destructive">
                        Baris {r.rowNumber}: {r.errors.join('; ')}
                      </p>
                    ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Guidebook & Transparent Governance */}
      <Card id="guidebook">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>User Guidebook Command Center Area 3</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <CommandCenterGuidebookPanel />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-brand-gold" aria-hidden="true" />
            <span>Transparansi Fitur Legacy &amp; Batasan Tata Kelola Keamanan</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs leading-5 text-muted-foreground">
          <p>
            • <strong>OCR Klien (Tesseract.js CDN) &amp; Unggah Screenshot Bukti:</strong> Ditunda
            sementara hingga kebijakan tata kelola penyimpanan &amp; bukti (<strong>OQ-04</strong>)
            disetujui manajemen; saat ini pencatatan referensi bukti dilakukan melalui field teks
            teraudit agar bebas ketergantungan CDN pihak ketiga.
          </p>
          <p>
            •{' '}
            <strong>Sinkronisasi OneDrive / File System Access &amp; Pixel-Tiling Desktop:</strong>{' '}
            Digantikan secara native oleh penyimpanan terpusat PostgreSQL + kontrol konflik versi
            (CONFLICT_VERSION), preset tersimpan lintas perangkat, serta mode responsif{' '}
            <strong>Standard View</strong> dan <strong>Command View</strong>.
          </p>
          <p>
            • <strong>Modul Non-Korporat yang Dipensiunkan:</strong> Widget rekomendasi pasar
            eksternal (halosky / proxy.cors.dev / api.co.id / TradingView), PIN akses client-side,
            dan hiburan SoundCloud Karaoke dipensiunkan permanen demi keamanan serta kepatuhan
            platform internal AREA 3.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
