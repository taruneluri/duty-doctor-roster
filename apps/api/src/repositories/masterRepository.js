import { query } from "../db/pool.js";
import { mapDoctor, mapEligibility, mapShift } from "./mappers.js";

export async function listDoctors(client = { query }) {
  const result = await client.query(
    `select *
     from doctors
     where is_active = true
     order by name`
  );
  return result.rows.map(mapDoctor);
}

export async function getDoctorById(client = { query }, id) {
  const result = await client.query(`select * from doctors where id = $1`, [id]);
  return result.rows[0] ? mapDoctor(result.rows[0]) : null;
}

export async function listShifts(client = { query }) {
  const result = await client.query(
    `select *
     from shift_types
     where is_active = true
     order by display_order`
  );
  return result.rows.map(mapShift);
}

export async function getShiftById(client = { query }, id) {
  const result = await client.query(`select * from shift_types where id = $1`, [id]);
  return result.rows[0] ? mapShift(result.rows[0]) : null;
}

export async function listEligibility(client = { query }) {
  const result = await client.query(
    `select e.*, s.code as shift_code
     from doctor_shift_eligibility e
     join shift_types s on s.id = e.shift_type_id
     join doctors d on d.id = e.doctor_id
     where d.is_active = true and s.is_active = true`
  );
  return result.rows.map(mapEligibility);
}
