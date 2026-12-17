#!/usr/bin/env bash
# Shared matcher for confidential paths blocked by Git hooks.
# Keep in sync with .gitignore and the strict invariant in AGENTS.md.
is_sensitive_path() {
  local path="$1"
  path="${path#./}"

  case "$path" in
    .env.example|*/.env.example) return 1 ;;
  esac

  case "$path" in
    Ekstrak/*|*/Ekstrak/*) return 0 ;;
    Dokumen_Mentah/*|*/Dokumen_Mentah/*) return 0 ;;
    data/*) return 0 ;;
    database/seed/catalog_versions*.json|database/seed/confidential/*) return 0 ;;
    .omp/*|.jspace/*|pgdata/*|*/pgdata/*) return 0 ;;
  esac

  case "${path##*/}" in
    DRIVE_KNOWLEDGE.md|KNOWLEDGE_BASE.md|ftmm_compass_clickup_setup.md|CLAUDE.md) return 0 ;;
    .env|.env.*|*.xlsx|*.xls|*.xlsm|*.pem|*.key|*.crt|*.cert|*.pfx|*.p12) return 0 ;;
    id_rsa*|id_ed25519*|laporan_audit_kurikulum_*) return 0 ;;
  esac

  if [[ "$path" != */* ]]; then
    case "$path" in
      [Kk]urikulum*|v2_[Kk]urikulum*) return 0 ;;
    esac
  fi

  return 1
}
