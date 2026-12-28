import pg from 'pg';

// Les dates sans heure restent des chaînes "AAAA-MM-JJ" : pas de décalage de fuseau.
pg.types.setTypeParser(1082, v => v);

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace('sslmode=require', 'sslmode=verify-full'),
  max: Number(process.env.PG_POOL_MAX || 5),
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 8000,
});
pool.on('error', err => console.error('pg', err.message));

export const query = async (text, params) => (await pool.query(text, params)).rows;
export const closeDb = () => pool.end();
