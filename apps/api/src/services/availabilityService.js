import { query } from "../db/pool.js";
import { isoDayOfWeek } from "../scheduler/dateUtils.js";

export async function getDoctorAvailability(doctorId, date) {
  const result = await query(
    `select d.id,
            d.name,
            d.weekly_off_day,
            exists (
              select 1 from doctor_leaves l
              where l.doctor_id = d.id and l.leave_date = $2 and l.status = 'approved'
            ) as on_leave,
            coalesce(jsonb_agg(distinct jsonb_build_object(
              'shiftCode', s.code,
              'shiftName', s.name,
              'isAllowed', e.is_allowed,
              'monthlyLimit', e.monthly_limit
            )) filter (where s.id is not null), '[]'::jsonb) as shift_eligibility,
            coalesce(jsonb_agg(distinct jsonb_build_object(
              'rosterDate', a.roster_date,
              'shiftCode', assigned_shift.code,
              'shiftName', assigned_shift.name
            )) filter (where a.id is not null), '[]'::jsonb) as assignments
     from doctors d
     left join doctor_shift_eligibility e on e.doctor_id = d.id
     left join shift_types s on s.id = e.shift_type_id
     left join roster_assignments a on a.doctor_id = d.id and a.roster_date = $2
     left join shift_types assigned_shift on assigned_shift.id = a.shift_type_id
     where d.id = $1
     group by d.id`,
    [doctorId, date]
  );

  const row = result.rows[0];
  if (!row) return null;

  const reasons = [];
  if (row.weekly_off_day === isoDayOfWeek(date)) reasons.push("Weekly off");
  if (row.on_leave) reasons.push("Approved leave");
  if (row.assignments.length > 0) reasons.push("Already assigned");

  return {
    doctorId: row.id,
    doctorName: row.name,
    date,
    available: reasons.length === 0,
    reasons,
    shiftEligibility: row.shift_eligibility,
    assignments: row.assignments
  };
}
