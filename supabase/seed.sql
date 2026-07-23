-- Idempotent seed data for Duty Doctor Roster.

insert into shift_types (
  code,
  name,
  start_time,
  end_time,
  crosses_midnight,
  female_only,
  minimum_doctors,
  display_order,
  retention_priority,
  allows_multiple_doctors,
  is_active
) values
  ('MORNING', 'Morning Shift', '08:00', '14:00', false, false, 1, 1, 2, false, true),
  ('DAY', 'Day Shift', '10:00', '18:00', false, false, 1, 2, 4, true, true),
  ('OBGYN', 'OBGYN Shift', '10:00', '18:00', false, true, 1, 3, 5, false, true),
  ('AFTERNOON', 'Afternoon Shift', '14:00', '20:00', false, false, 1, 4, 3, false, true),
  ('NIGHT', 'Night Shift', '20:00', '08:00', true, false, 1, 5, 1, false, true)
on conflict (code) do update set
  name = excluded.name,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  crosses_midnight = excluded.crosses_midnight,
  female_only = excluded.female_only,
  minimum_doctors = excluded.minimum_doctors,
  display_order = excluded.display_order,
  retention_priority = excluded.retention_priority,
  allows_multiple_doctors = excluded.allows_multiple_doctors,
  is_active = excluded.is_active;

insert into doctors (
  name,
  gender,
  weekly_off_day,
  max_shifts_per_week,
  post_night_recovery_required,
  consecutive_nights_allowed,
  is_active
) values
  ('Dr. Meera Kapoor', 'Female', 3, 6, true, false, true),
  ('Dr. Rohan Khanna', 'Male', 5, 6, false, true, true),
  ('Dr. Aditya Nair', 'Male', 4, 6, true, false, true),
  ('Dr. Priya Sharma', 'Female', 2, 6, true, false, true),
  ('Dr. Imran Siddiqui', 'Male', 7, 6, true, false, true),
  ('Dr. Kavya Menon', 'Female', 6, 6, true, false, true)
on conflict (name) do update set
  gender = excluded.gender,
  weekly_off_day = excluded.weekly_off_day,
  max_shifts_per_week = excluded.max_shifts_per_week,
  post_night_recovery_required = excluded.post_night_recovery_required,
  consecutive_nights_allowed = excluded.consecutive_nights_allowed,
  is_active = excluded.is_active;

insert into doctor_shift_eligibility (doctor_id, shift_type_id, is_allowed, monthly_limit, weekly_limit)
select d.id, s.id,
  case
    when d.name = 'Dr. Rohan Khanna' and s.code = 'OBGYN' then false
    when d.name = 'Dr. Aditya Nair' and s.code = 'OBGYN' then false
    when d.name = 'Dr. Imran Siddiqui' and s.code in ('MORNING', 'AFTERNOON', 'OBGYN') then false
    else true
  end as is_allowed,
  case when d.name = 'Dr. Imran Siddiqui' and s.code = 'NIGHT' then 2 else null end as monthly_limit,
  null as weekly_limit
from doctors d
cross join shift_types s
on conflict (doctor_id, shift_type_id) do update set
  is_allowed = excluded.is_allowed,
  monthly_limit = excluded.monthly_limit,
  weekly_limit = excluded.weekly_limit;

insert into doctor_rules (doctor_id, rule_code, rule_value, is_active)
select id, 'ROHAN_WEEKLY_PATTERN', '{"night_days":[1,2,3,4],"night_target":4,"morning_target":1,"afternoon_target":1}'::jsonb, true
from doctors where name = 'Dr. Rohan Khanna'
on conflict (doctor_id, rule_code) do update set rule_value = excluded.rule_value, is_active = true;

insert into doctor_rules (doctor_id, rule_code, rule_value, is_active)
select id, 'IMRAN_NIGHT_LIMIT', '{"monthly_limit":2,"standard_shift":"DAY"}'::jsonb, true
from doctors where name = 'Dr. Imran Siddiqui'
on conflict (doctor_id, rule_code) do update set rule_value = excluded.rule_value, is_active = true;

insert into doctor_rules (doctor_id, rule_code, rule_value, is_active)
select id, 'OBGYN_ELIGIBLE', '{"eligible":true}'::jsonb, true
from doctors where name in ('Dr. Meera Kapoor', 'Dr. Priya Sharma', 'Dr. Kavya Menon')
on conflict (doctor_id, rule_code) do update set rule_value = excluded.rule_value, is_active = true;

insert into doctor_leaves (doctor_id, leave_date, reason, status)
select d.id, v.leave_date::date, v.reason, 'approved'
from (
  values
    ('Dr. Meera Kapoor', '2026-06-05', 'Seed approved leave'),
    ('Dr. Aditya Nair', '2026-06-12', 'Seed approved leave'),
    ('Dr. Priya Sharma', '2026-06-19', 'Seed approved leave'),
    ('Dr. Kavya Menon', '2026-06-23', 'Seed approved leave')
) as v(name, leave_date, reason)
join doctors d on d.name = v.name
on conflict (doctor_id, leave_date) do update set
  reason = excluded.reason,
  status = 'approved';
