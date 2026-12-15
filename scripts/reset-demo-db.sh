#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Safe Local Demo Database Reset Guard — AREA 3 — Performance & Rewards Hub
#
# STRICTLY FOR LOCAL DEVELOPMENT ONLY.
# Refuses execution against non-local URLs, production NODE_ENV, or without
# deliberate human confirmation.
# ==============================================================================

if [[ "${NODE_ENV:-development}" == "production" ]]; then
  echo "ERROR: Refusing demo reset while NODE_ENV=production." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

if [[ -f ".env.local" ]]; then
  SUPABASE_URL_LINE="$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' .env.local || true)"
  if [[ -n "$SUPABASE_URL_LINE" ]] && [[ "$SUPABASE_URL_LINE" != *"127.0.0.1"* ]] && [[ "$SUPABASE_URL_LINE" != *"localhost"* ]]; then
    echo "ERROR: .env.local NEXT_PUBLIC_SUPABASE_URL points outside localhost ($SUPABASE_URL_LINE)." >&2
    echo "Demo reset is strictly restricted to local Docker/OrbStack Supabase." >&2
    exit 1
  fi
fi

if [[ "${DATABASE_URL:-}" != "" ]] && [[ "${DATABASE_URL}" != *"127.0.0.1"* ]] && [[ "${DATABASE_URL}" != *"localhost"* ]]; then
  echo "ERROR: DATABASE_URL points outside localhost. Aborting destructive reset." >&2
  exit 1
fi

STATUS_OUT="$(npx supabase status 2>&1 || true)"
if [[ "$STATUS_OUT" != *"127.0.0.1:54322"* ]]; then
  echo "ERROR: Local Supabase stack on 127.0.0.1:54322 does not appear to be running." >&2
  echo "Start local Supabase first with: npx supabase start" >&2
  exit 1
fi

CONFIRM_ARG="${1:-}"
if [[ "$CONFIRM_ARG" != "--confirm-local-demo-reset" ]]; then
  echo "PERINGATAN: Operasi ini akan MENGHAPUS data lokal 127.0.0.1:54322 dan memuat ulang seed sintetis."
  echo "Remote linked cloud project TIDAK tersentuh."
  read -r -p "Ketik 'RESET AREA3 DEMO' untuk melanjutkan: " USER_INPUT
  if [[ "$USER_INPUT" != "RESET AREA3 DEMO" ]]; then
    echo "Dibatalkan."
    exit 1
  fi
fi

echo "Menjalankan reset database lokal + seed sintetis Area 3..."
npx supabase db reset
echo "Selesai. Database demonstrasi lokal bersih dan siap digunakan."
