import pg from "pg";
import { requireDatabaseUrl } from "../config/env.js";

const { Pool } = pg;

let pool;

export function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: requireDatabaseUrl(),
      ssl: process.env.PGSSL === "false" ? false : { rejectUnauthorized: false },
      max: 10
    });
  }

  return pool;
}

export function query(text, params = []) {
  return getPool().query(text, params);
}
