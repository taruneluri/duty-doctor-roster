-- Duty Doctor Roster schema for Supabase PostgreSQL.
-- Run this file first in a fresh Supabase project, then run seed.sql.

create extension if not exists pgcrypto;

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists doctors (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  gender text not null check (gender in ('Female', 'Male')),
  weekly_off_day smallint not null check (weekly_off_day between 1 and 7),
  max_shifts_per_week integer not null default 6 check (max_shifts_per_week > 0),
  post_night_recovery_required boolean not null default true,
  consecutive_nights_allowed boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column doctors.weekly_off_day is 'ISO day of week: Monday=1 through Sunday=7.';

drop trigger if exists doctors_set_updated_at on doctors;
create trigger doctors_set_updated_at
before update on doctors
for each row execute function set_updated_at();

create table if not exists shift_types (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text unique not null,
  start_time time not null,
  end_time time not null,
  crosses_midnight boolean not null default false,
  female_only boolean not null default false,
  minimum_doctors integer not null default 1 check (minimum_doctors > 0),
  display_order integer not null,
  retention_priority integer not null,
  allows_multiple_doctors boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column shift_types.retention_priority is 'Lower number means the shift is retained sooner during reduced staffing.';

drop trigger if exists shift_types_set_updated_at on shift_types;
create trigger shift_types_set_updated_at
before update on shift_types
for each row execute function set_updated_at();

create table if not exists doctor_shift_eligibility (
  doctor_id uuid not null references doctors(id) on delete cascade,
  shift_type_id uuid not null references shift_types(id) on delete cascade,
  is_allowed boolean not null default true,
  monthly_limit integer null check (monthly_limit is null or monthly_limit >= 0),
  weekly_limit integer null check (weekly_limit is null or weekly_limit >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (doctor_id, shift_type_id)
);

drop trigger if exists doctor_shift_eligibility_set_updated_at on doctor_shift_eligibility;
create trigger doctor_shift_eligibility_set_updated_at
before update on doctor_shift_eligibility
for each row execute function set_updated_at();

create table if not exists doctor_rules (
  doctor_id uuid not null references doctors(id) on delete cascade,
  rule_code text not null,
  rule_value jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (doctor_id, rule_code)
);

drop trigger if exists doctor_rules_set_updated_at on doctor_rules;
create trigger doctor_rules_set_updated_at
before update on doctor_rules
for each row execute function set_updated_at();

create table if not exists doctor_leaves (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references doctors(id) on delete cascade,
  leave_date date not null,
  reason text,
  status text not null default 'approved' check (status in ('approved', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (doctor_id, leave_date)
);

create index if not exists idx_doctor_leaves_month on doctor_leaves (leave_date);

drop trigger if exists doctor_leaves_set_updated_at on doctor_leaves;
create trigger doctor_leaves_set_updated_at
before update on doctor_leaves
for each row execute function set_updated_at();

create table if not exists monthly_rosters (
  id uuid primary key default gen_random_uuid(),
  roster_month date unique not null,
  status text not null default 'draft' check (status in ('draft', 'generated', 'validated')),
  generation_version integer not null default 0,
  generated_at timestamptz,
  generated_by text,
  validation_status text not null default 'not_run',
  generation_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint roster_month_is_first_day check (date_trunc('month', roster_month)::date = roster_month)
);

drop trigger if exists monthly_rosters_set_updated_at on monthly_rosters;
create trigger monthly_rosters_set_updated_at
before update on monthly_rosters
for each row execute function set_updated_at();

create table if not exists roster_day_shifts (
  id uuid primary key default gen_random_uuid(),
  roster_id uuid not null references monthly_rosters(id) on delete cascade,
  roster_date date not null,
  shift_type_id uuid not null references shift_types(id),
  is_active boolean not null default true,
  source text not null default 'generated' check (source in ('generated', 'manual')),
  is_manual_override boolean not null default false,
  inactive_reason text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (roster_id, roster_date, shift_type_id)
);

create index if not exists idx_roster_day_shifts_date on roster_day_shifts (roster_id, roster_date);

drop trigger if exists roster_day_shifts_set_updated_at on roster_day_shifts;
create trigger roster_day_shifts_set_updated_at
before update on roster_day_shifts
for each row execute function set_updated_at();

create table if not exists roster_assignments (
  id uuid primary key default gen_random_uuid(),
  roster_id uuid not null references monthly_rosters(id) on delete cascade,
  roster_date date not null,
  shift_type_id uuid not null references shift_types(id),
  doctor_id uuid not null references doctors(id),
  allows_multiple_doctors_snapshot boolean not null default false,
  source text not null check (source in ('generated', 'manual')),
  is_manual_override boolean not null default false,
  override_note text,
  has_validation_violation boolean not null default false,
  violation_codes jsonb not null default '[]'::jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (roster_id, roster_date, shift_type_id, doctor_id),
  unique (roster_id, roster_date, doctor_id)
);

create unique index if not exists roster_single_doctor_slot
on roster_assignments (roster_id, roster_date, shift_type_id)
where allows_multiple_doctors_snapshot = false;

create index if not exists idx_roster_assignments_roster_date on roster_assignments (roster_id, roster_date);
create index if not exists idx_roster_assignments_doctor_date on roster_assignments (doctor_id, roster_date);

drop trigger if exists roster_assignments_set_updated_at on roster_assignments;
create trigger roster_assignments_set_updated_at
before update on roster_assignments
for each row execute function set_updated_at();

create table if not exists roster_validation_results (
  id uuid primary key default gen_random_uuid(),
  roster_id uuid not null references monthly_rosters(id) on delete cascade,
  roster_date date,
  doctor_id uuid references doctors(id),
  shift_type_id uuid references shift_types(id),
  severity text not null check (severity in ('error', 'warning', 'info')),
  rule_code text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_validation_roster_severity on roster_validation_results (roster_id, severity);

create table if not exists roster_generation_runs (
  id uuid primary key default gen_random_uuid(),
  roster_id uuid references monthly_rosters(id) on delete set null,
  roster_month date not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null check (status in ('running', 'completed', 'failed')),
  preserved_manual_count integer not null default 0,
  generated_assignment_count integer not null default 0,
  warnings_count integer not null default 0,
  errors_count integer not null default 0,
  summary jsonb not null default '{}'::jsonb
);

comment on table roster_assignments is 'Generated and manual duty assignments. Day Shift supports multiple doctors through allows_multiple_doctors_snapshot.';
comment on table roster_day_shifts is 'Stores active/inactive status for every date and shift, including manual deactivations.';
comment on table roster_validation_results is 'Machine-readable validation errors and warnings created by generation, validation, and manual edits.';
