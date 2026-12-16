import { fireEvent, render, screen } from '@testing-library/react';
import { Award } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { FeaturedCampaignHero } from '@/components/arena/featured-campaign-hero';
import { ResponsivePodium } from '@/components/arena/leaderboard-preview';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { MetricCard } from '@/components/ui/metric-card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { SubmissionForm } from '@/features/submissions/components/submission-form';

vi.mock('@/features/submissions/actions', () => ({
  createSubmissionAction: vi.fn().mockResolvedValue({ ok: false, error: 'Recoverable test error' }),
}));

describe('Sprint 02 design system & shared UI components', () => {
  it('renders semantic Indonesian StatusBadge labels', () => {
    render(
      <div>
        <StatusBadge status="submitted" />
        <StatusBadge status="approved" />
        <StatusBadge status="revision_requested" />
        <StatusBadge status="finalized" />
      </div>,
    );

    expect(screen.getByText('Menunggu Verifikasi')).toBeTruthy();
    expect(screen.getByText('Disetujui')).toBeTruthy();
    expect(screen.getByText('Perlu Revisi')).toBeTruthy();
    expect(screen.getByText('Final')).toBeTruthy();
  });

  it('renders accessible ProgressBar percentages and MetricCard values', () => {
    render(
      <div>
        <MetricCard label="Poin Terverifikasi" value="350" detail="Akumulasi resmi" />
        <ProgressBar label="Progres Reward" value={150} max={200} />
        <ProgressBar label="Target Lampau" value={150} max={100} />
      </div>,
    );
    expect(screen.getByText('Poin Terverifikasi')).toBeTruthy();
    expect(screen.getByText('350')).toBeTruthy();
    const bar = screen.getByRole('progressbar', { name: 'Progres Reward' });
    expect(bar.getAttribute('aria-valuenow')).toBe('75');
    expect(screen.getByText('150 / 200 (75%)')).toBeTruthy();
    const overBar = screen.getByRole('progressbar', { name: 'Target Lampau' });
    expect(overBar.getAttribute('aria-valuenow')).toBe('100');
    expect(screen.getByText(/Target terlampaui \+50 poin \(capaian aktual 150%\)/i)).toBeTruthy();
  });

  it('renders FeaturedCampaignHero, StateBanner, and EmptyState consistently', () => {
    render(
      <div>
        <FeaturedCampaignHero
          campaignId="camp-1"
          title="Year-End Championship 2026"
          description="Deskripsi kompetisi demo"
          deadlineLabel="31 Des 2026"
          isDemo
          verifiedPoints={120}
          targetPoints={200}
          targetLabel="Target Milestone"
          categories={['Trading Saham', 'General Event']}
        />
        <StateBanner tone="denied" title="Akses Dibatasi" description="Scope tidak sesuai" />
        <EmptyState icon={Award} title="Belum ada data" description="Kirim pencapaian baru." />
      </div>,
    );

    expect(screen.getByText('Year-End Championship 2026')).toBeTruthy();
    expect(screen.getByText('Demo Sintetis')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Akses Dibatasi');
    expect(screen.getByText('Belum ada data')).toBeTruthy();
  });

  it('handles ConfirmDialog confirmation and cancellation cleanly', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Konfirmasi Tindakan"
        description="Apakah Anda yakin?"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Konfirmasi' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('computes dynamic rule-based point estimates inside SubmissionForm', () => {
    render(
      <SubmissionForm
        initialIdempotencyKey="11111111-1111-4111-8111-111111111111"
        campaigns={[
          {
            id: '50000000-0000-4000-8000-000000000001',
            code: 'YEC-2026',
            title: 'Year-End Championship 2026',
            description: 'Demo campaign',
            status: 'active',
            starts_at: '2026-09-30T17:00:00Z',
            ends_at: '2026-12-31T16:59:59Z',
            submission_deadline_at: '2026-12-31T16:59:59Z',
            eligibility_mode: 'open_all',
            is_placeholder_demo: true,
          },
        ]}
        activities={[
          {
            id: '70000000-0000-4000-8000-000000000001',
            campaign_id: '50000000-0000-4000-8000-000000000001',
            category_id: '60000000-0000-4000-8000-000000000001',
            code: 'ACT_1',
            name: 'Aktivitas Trading',
            description: 'Demo activity',
            requires_attachment: false,
            categories: { id: '60000000-0000-4000-8000-000000000001', name: 'Trading Saham' },
            point_rules: [
              {
                id: '80000000-0000-4000-8000-000000000001',
                rule_name: 'Points per Unit Rule',
                base_points: 50,
                max_points: 500,
                scoring_mode: 'manual_bounded',
                rule_type: 'points_per_quantity',
                rounding_mode: 'nearest_integer',
                max_claim_quantity: 10,
                rule_config: { points_per_unit: 40 },
                is_placeholder_demo: true,
                is_active: true,
              },
            ],
          },
        ]}
      />,
    );

    const qtyInput = screen.getByLabelText(/Kuantitas \/ Nilai Pencapaian/i);
    expect(screen.getByText('Estimasi belum dapat dihitung')).toBeTruthy();
    fireEvent.change(qtyInput, { target: { value: '3' } });
    expect(screen.getByText('120 poin')).toBeTruthy();
    expect(
      screen.getByText(/Poin akan masuk ke klasemen setelah pengajuan disetujui/i),
    ).toBeTruthy();
  });

  it('hides quantity field for simple fixed rules and auto-populates title', () => {
    render(
      <SubmissionForm
        initialIdempotencyKey="11111111-1111-4111-8111-111111111112"
        defaultOccurredAt="2026-12-15"
        campaigns={[
          {
            id: '50000000-0000-4000-8000-000000000001',
            code: 'YEC-2026',
            title: 'Year-End Championship 2026',
            description: 'Demo campaign',
            status: 'active',
            starts_at: '2026-09-30T17:00:00Z',
            ends_at: '2026-12-31T16:59:59Z',
            submission_deadline_at: '2026-12-31T16:59:59Z',
            eligibility_mode: 'open_all',
            is_placeholder_demo: true,
          },
        ]}
        activities={[
          {
            id: '70000000-0000-4000-8000-000000000002',
            campaign_id: '50000000-0000-4000-8000-000000000001',
            category_id: '60000000-0000-4000-8000-000000000002',
            code: 'YEC_GENERAL_EVENT_SESSION',
            name: 'Partisipasi Event Area 3 (Demo)',
            description: 'Demo fixed event',
            requires_attachment: false,
            categories: {
              id: '60000000-0000-4000-8000-000000000002',
              code: 'GENERAL_EVENT',
              name: 'General Event',
            },
            point_rules: [
              {
                id: '80000000-0000-4000-8000-000000000002',
                rule_name: 'Fictional Demo Rule — General Event v1',
                base_points: 50,
                max_points: 200,
                scoring_mode: 'fixed',
                rule_type: 'fixed',
                is_placeholder_demo: true,
                is_active: true,
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.queryByLabelText(/Kuantitas \/ Nilai Pencapaian/i)).toBeNull();
    expect(screen.getByDisplayValue('Partisipasi Event Area 3 (2026-12-15)')).toBeTruthy();
    expect(screen.getByText('50 poin')).toBeTruthy();
  });

  it('orders podium #1 first in DOM for mobile and labels tied ranks explicitly', () => {
    const { container } = render(
      <ResponsivePodium
        entries={[
          {
            userId: 'u-1',
            rank: 1,
            fullName: 'Peserta A',
            employeeCode: 'E1',
            regionName: 'Jabar Juara',
            points: 200,
          },
          {
            userId: 'u-2',
            rank: 1,
            fullName: 'Peserta B',
            employeeCode: 'E2',
            regionName: 'Jateng DIY',
            points: 200,
          },
          {
            userId: 'u-3',
            rank: 3,
            fullName: 'Peserta C',
            employeeCode: 'E3',
            regionName: 'Kalimantan',
            points: 100,
          },
        ]}
      />,
    );

    const names = Array.from(container.querySelectorAll('p.text-base')).map((n) => n.textContent);
    expect(names).toEqual(['Peserta A', 'Peserta B', 'Peserta C']);
    expect(screen.getAllByText(/Emas · #1 \(Seri\)/i)).toHaveLength(2);
  });

  it('renders helpful empty podium state when no participant has points', () => {
    render(<ResponsivePodium entries={[]} />);
    expect(screen.getByText(/Podium Teratas Masih Terbuka/i)).toBeTruthy();
  });
});
