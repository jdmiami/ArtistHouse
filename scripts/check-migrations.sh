#!/usr/bin/env bash
# Applies every migration, in order, to an empty Postgres. Needs the usual PG* variables; never point it at a real database.
set -euo pipefail
case "${PGHOST:-}" in localhost|127.0.0.1|/tmp) ;; *) echo "Refusing: PGHOST must be local." >&2; exit 1 ;; esac
cd "$(dirname "$0")/.."
export PGDATABASE=migration_check
psql -d postgres -qc 'drop database if exists migration_check with (force)' -c 'create database migration_check'
run() { psql -v ON_ERROR_STOP=1 -q "$@" >/dev/null; }
# The few things Supabase sets up before the first migration.
run <<'SQL'
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop;
end $$;
create schema extensions;
create extension pgcrypto with schema extensions;
alter database migration_check set search_path = public, extensions;
SQL
for f in supabase/migrations/*.sql; do
  echo "$f"
  # pg_cron and pg_net exist only on Supabase; skip from there to the end of the file.
  sed '/create extension if not exists pg_cron/,$d' "$f" | run -1
done
open=$(psql -Atc "select string_agg(tablename, ', ') from pg_tables where schemaname = 'public' and not rowsecurity")
if [ -n "$open" ]; then echo "Tables without row level security: $open" >&2; exit 1; fi
echo "Migrations OK"
