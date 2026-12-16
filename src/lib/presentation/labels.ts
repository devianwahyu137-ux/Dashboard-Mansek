const AUDIT_ACTION_LABELS: Record<string, string> = {
  'auth.login': 'Masuk ke platform',
  'auth.logout': 'Keluar dari sesi',
  'submission.approved': 'Pengajuan disetujui & poin dicatat',
  'submission.rejected': 'Pengajuan ditolak',
  'submission.revision_requested': 'Permintaan revisi pengajuan',
  'submission.review.approved': 'Pengajuan disetujui & poin dicatat',
  'submission.review.rejected': 'Pengajuan ditolak',
  'submission.review.revision_requested': 'Permintaan revisi pengajuan',
  'submission.submitted': 'Pengajuan baru dikirim',
  'submission.resubmitted': 'Pengajuan revisi dikirim ulang',
  'submission.withdrawn': 'Pengajuan dibatalkan peserta',
  'campaign.created': 'Kompetisi baru dibuat (Draf)',
  'campaign.updated': 'Detail kompetisi diperbarui',
  'campaign.status_changed': 'Status kompetisi diubah',
  'campaign.finalized': 'Kompetisi difinalisasi & peringkat dibekukan',
  'category.created': 'Kategori aktivitas baru ditambahkan',
  'activity_and_rule.created': 'Aktivitas & aturan poin baru dikonfigurasi',
  'activity.status_changed': 'Status aktivitas diubah',
  'point_rule.version_created': 'Versi aturan poin baru diterbitkan',
  'campaign_participant.updated': 'Kepesertaan kompetisi diperbarui',
  'profile.admin_updated': 'Profil / wilayah / status peserta diubah',
  'user_role.assigned': 'Peran akses baru ditetapkan',
  'user_role.revoked': 'Peran akses dinonaktifkan',
  'ledger.admin_adjustment': 'Penyesuaian saldo poin tercatat',
  'ledger.reversal': 'Pembatalan kompensasi entri poin',
  'ledger.reversed': 'Pembatalan kompensasi entri poin',
  'seed.initialized': 'Inisialisasi data demonstrasi',
  'reward.created': 'Program reward baru ditambahkan',
  'reward.updated': 'Pengaturan reward katalog diperbarui',
  'reward.assigned': 'Reward ditetapkan ke peserta',
  'reward_award.status_changed': 'Status distribusi reward diperbarui',
};

const RULE_TYPE_LABELS: Record<string, string> = {
  fixed: 'Poin Tetap per Aktivitas',
  points_per_quantity: 'Poin per Jumlah / Kuantitas',
  threshold: 'Target Bertingkat (Threshold)',
  milestone: 'Pencapaian Milestone',
  authorized_bonus: 'Bonus Terotorisasi',
  authorized_penalty: 'Pengurangan Terotorisasi',
  tiered_placeholder: 'Target Bertingkat',
  manual_bounded: 'Terbatas Terkonfigurasi',
};

const ROUNDING_LABELS: Record<string, string> = {
  nearest_integer: 'Bulatkan Terdekat',
  floor: 'Bulatkan ke Bawah',
  ceiling: 'Bulatkan ke Atas',
};

const REWARD_TYPE_LABELS: Record<string, string> = {
  recognition: 'Penghargaan / Sertifikat',
  tier_badge: 'Lencana Pencapaian',
  merchandise_placeholder: 'Apresiasi Merchandise Internal',
  incentive_placeholder: 'Insentif Program Internal',
};

const ELIGIBILITY_MODE_LABELS: Record<string, string> = {
  open_all: 'Terbuka untuk Semua Karyawan Area 3',
  enrolled_only: 'Hanya Peserta Terdaftar',
};

const ELIGIBILITY_STATUS_LABELS: Record<string, string> = {
  eligible: 'Memenuhi Syarat',
  ineligible: 'Tidak Memenuhi Syarat',
  withdrawn: 'Mengundurkan Diri',
};

const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  draft: 'Draf',
  submitted: 'Menunggu Verifikasi',
  under_review: 'Dalam Review',
  revision_requested: 'Perlu Revisi',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  withdrawn: 'Dibatalkan',
};

const LEDGER_ENTRY_LABELS: Record<string, string> = {
  submission_award: 'Poin Klaim Disetujui',
  admin_adjustment: 'Penyesuaian Admin',
  reversal: 'Kompensasi Pembatalan',
};

const AUDIT_ENTITY_LABELS: Record<string, string> = {
  submission: 'Pengajuan',
  campaign: 'Kompetisi',
  category: 'Kategori',
  activity: 'Aktivitas',
  point_rule: 'Aturan Poin',
  profile: 'Profil Peserta',
  point_ledger: 'Catatan Poin Resmi',
  reward: 'Program Reward',
  reward_award: 'Pemberian Reward',
};

export function formatAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action.replace(/[._]/g, ' ');
}

export function formatAuditEntityLabel(entityType: string): string {
  return AUDIT_ENTITY_LABELS[entityType] ?? entityType.replace(/[_]/g, ' ');
}

export function formatRuleTypeLabel(ruleType: string | null | undefined): string {
  if (!ruleType) return 'Poin Terkonfigurasi';
  return RULE_TYPE_LABELS[ruleType] ?? ruleType.replace(/[_]/g, ' ');
}

export function formatRoundingLabel(roundingMode: string | null | undefined): string {
  if (!roundingMode) return 'Bulatkan Terdekat';
  return ROUNDING_LABELS[roundingMode] ?? roundingMode;
}

export function formatRewardTypeLabel(rewardType: string | null | undefined): string {
  if (!rewardType) return 'Penghargaan';
  return REWARD_TYPE_LABELS[rewardType] ?? rewardType.replace(/[_]/g, ' ');
}

export function formatEligibilityModeLabel(mode: string | null | undefined): string {
  if (!mode) return 'Terbuka';
  return ELIGIBILITY_MODE_LABELS[mode] ?? mode;
}

export function formatEligibilityStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Terdaftar';
  return ELIGIBILITY_STATUS_LABELS[status] ?? status;
}

export function formatSubmissionStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Tidak Diketahui';
  return SUBMISSION_STATUS_LABELS[status] ?? status;
}

export function formatLedgerEntryLabel(entryType: string | null | undefined): string {
  if (!entryType) return 'Catatan Poin';
  return LEDGER_ENTRY_LABELS[entryType] ?? entryType;
}

const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  draft: 'Draf',
  active: 'Aktif',
  paused: 'Dijeda',
  closed: 'Pengajuan Ditutup',
  finalized: 'Final',
  archived: 'Diarsipkan',
};

const REWARD_AWARD_STATUS_LABELS: Record<string, string> = {
  pending_fulfillment: 'Menunggu Distribusi',
  awarded: 'Ditetapkan',
  fulfilled: 'Didistribusikan',
  revoked: 'Dicabut',
};

export function formatCampaignStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Tidak Diketahui';
  return CAMPAIGN_STATUS_LABELS[status] ?? status;
}

export function formatRewardAwardStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Tidak Diketahui';
  return REWARD_AWARD_STATUS_LABELS[status] ?? status;
}
