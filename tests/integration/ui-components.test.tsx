import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StatusBadge } from '@/components/ui/status-badge';
import { SubmissionForm } from '@/features/submissions/components/submission-form';

vi.mock('@/features/submissions/actions', () => ({
  createSubmissionAction: vi.fn().mockResolvedValue({ ok: false, error: 'Recoverable test error' }),
}));

describe('Phase 02-04 shared & submission UI components', () => {
  it('renders semantic Indonesian StatusBadge labels', () => {
    render(
      <div>
        <StatusBadge status="submitted" />
        <StatusBadge status="approved" />
        <StatusBadge status="revision_requested" />
        <StatusBadge status="finalized" />
      </div>,
    );

    expect(screen.getByText('Menunggu Review')).toBeTruthy();
    expect(screen.getByText('Disetujui')).toBeTruthy();
    expect(screen.getByText('Perlu Revisi')).toBeTruthy();
    expect(screen.getByText('Difinalisasi')).toBeTruthy();
  });

  it('renders accessible ProgressBar percentages', () => {
    render(<ProgressBar label="Progres Reward" value={150} max={200} />);
    const bar = screen.getByRole('progressbar', { name: 'Progres Reward' });
    expect(bar.getAttribute('aria-valuenow')).toBe('75');
    expect(screen.getByText('150 / 200 (75%)')).toBeTruthy();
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
    fireEvent.change(qtyInput, { target: { value: '3' } });
    expect(screen.getByText('120 poin')).toBeTruthy();
  });
});
