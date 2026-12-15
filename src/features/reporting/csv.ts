export interface ExportSubmissionRow {
  id: string;
  campaign_id: string;
  region_id: string;
  status: string;
  claimed_points: number;
  awarded_points: number;
  submitted_at: string | null;
  reviewed_at: string | null;
}

export function escapeCsvValue(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function submissionsToCsv(rows: readonly ExportSubmissionRow[]): string {
  const header = [
    'submission_id',
    'campaign_id',
    'region_id',
    'status',
    'claimed_points',
    'awarded_points',
    'submitted_at',
    'reviewed_at',
  ];
  const lines = rows.map((row) =>
    [
      row.id,
      row.campaign_id,
      row.region_id,
      row.status,
      row.claimed_points,
      row.awarded_points,
      row.submitted_at,
      row.reviewed_at,
    ]
      .map((value) => escapeCsvValue(value))
      .join(','),
  );
  return [header.join(','), ...lines].join('\r\n');
}
