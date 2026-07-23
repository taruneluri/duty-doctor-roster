import { query } from "../db/pool.js";
import { monthStart, nextMonthStart } from "../scheduler/dateUtils.js";
import { mapLeave } from "./mappers.js";

export async function listLeaves(client = { query }, { year, month, doctorId } = {}) {
  const params = [];
  const where = ["l.status = 'approved'"];

  if (year && month) {
    params.push(monthStart(year, month), nextMonthStart(year, month));
    where.push(`l.leave_date >= $${params.length - 1}`);
    where.push(`l.leave_date < $${params.length}`);
  }

  if (doctorId) {
    params.push(doctorId);
    where.push(`l.doctor_id = $${params.length}`);
  }

  const result = await client.query(
    `select l.*, d.name as doctor_name
     from doctor_leaves l
     join doctors d on d.id = l.doctor_id
     where ${where.join(" and ")}
     order by l.leave_date, d.name`,
    params
  );

  return result.rows.map(mapLeave);
}

export async function createLeave(client = { query }, input) {
  const result = await client.query(
    `insert into doctor_leaves (doctor_id, leave_date, reason, status)
     values ($1, $2, $3, 'approved')
     on conflict (doctor_id, leave_date)
     do update set reason = excluded.reason, status = 'approved'
     returning *`,
    [input.doctorId, input.leaveDate, input.reason ?? null]
  );
  return getLeaveById(client, result.rows[0].id);
}

export async function updateLeave(client = { query }, id, input) {
  const result = await client.query(
    `update doctor_leaves
     set doctor_id = coalesce($2, doctor_id),
         leave_date = coalesce($3, leave_date),
         reason = $4,
         status = coalesce($5, status)
     where id = $1
     returning *`,
    [id, input.doctorId ?? null, input.leaveDate ?? null, input.reason ?? null, input.status ?? null]
  );
  return result.rows[0] ? getLeaveById(client, result.rows[0].id) : null;
}

export async function deleteLeave(client = { query }, id) {
  const result = await client.query(`delete from doctor_leaves where id = $1 returning id`, [id]);
  return result.rowCount > 0;
}

export async function getLeaveById(client = { query }, id) {
  const result = await client.query(
    `select l.*, d.name as doctor_name
     from doctor_leaves l
     join doctors d on d.id = l.doctor_id
     where l.id = $1`,
    [id]
  );
  return result.rows[0] ? mapLeave(result.rows[0]) : null;
}
