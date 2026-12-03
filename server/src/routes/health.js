import { Router } from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// GET /api/health  -> confirms the API is up and the database is reachable
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const { rows } = await query('SELECT NOW() AS time');
    const counts = await query(
      `SELECT (SELECT COUNT(*) FROM products)::int AS products,
              (SELECT COUNT(*) FROM categories)::int AS categories,
              (SELECT COUNT(*) FROM vehicles)::int AS vehicles`
    ).catch(() => ({ rows: [null] })); // tables may not exist before the schema is run
    res.json({ status: 'ok', dbTime: rows[0].time, counts: counts.rows[0] });
  })
);

export default router;
