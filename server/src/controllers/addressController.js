import { query, pool } from '../config/db.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

const clean = (v) => String(v ?? '').trim();

function readAddress(body) {
  const a = {
    full_name: clean(body.full_name),
    phone: clean(body.phone),
    line1: clean(body.line1),
    line2: clean(body.line2),
    city: clean(body.city),
    state: clean(body.state),
    pincode: clean(body.pincode),
    country: clean(body.country) || 'India',
    is_default: Boolean(body.is_default),
  };
  if (a.full_name.length < 2) throw new HttpError(400, 'Please enter the full name');
  if (!/^[0-9+\-\s]{10,15}$/.test(a.phone)) throw new HttpError(400, 'Please enter a valid phone number');
  if (a.line1.length < 3) throw new HttpError(400, 'Please enter the address');
  if (!a.city) throw new HttpError(400, 'Please enter the city');
  if (!a.state) throw new HttpError(400, 'Please enter the state');
  if (!/^\d{6}$/.test(a.pincode)) throw new HttpError(400, 'Pincode must be 6 digits');
  return a;
}

// GET /api/addresses
export const listAddresses = asyncHandler(async (req, res) => {
  const { rows } = await query(
    'SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, id DESC',
    [req.user.id]
  );
  res.json({ addresses: rows });
});

// POST /api/addresses
export const createAddress = asyncHandler(async (req, res) => {
  const a = readAddress(req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const count = await client.query('SELECT COUNT(*)::int AS n FROM addresses WHERE user_id = $1', [req.user.id]);
    const makeDefault = a.is_default || count.rows[0].n === 0; // the first address is always the default
    if (makeDefault) await client.query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [req.user.id]);
    const { rows } = await client.query(
      `INSERT INTO addresses (user_id, full_name, phone, line1, line2, city, state, pincode, country, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [req.user.id, a.full_name, a.phone, a.line1, a.line2 || null, a.city, a.state, a.pincode, a.country, makeDefault]
    );
    await client.query('COMMIT');
    res.status(201).json({ address: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
});

// PUT /api/addresses/:id  (edit one of your own addresses; old orders keep their own copy)
export const updateAddress = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const a = readAddress(req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query('SELECT is_default FROM addresses WHERE id = $1 AND user_id = $2 FOR UPDATE', [id, req.user.id]);
    if (!cur.rowCount) throw new HttpError(404, 'Address not found');
    // The default can only be moved by choosing another address as default, so there is always exactly one
    const makeDefault = a.is_default || cur.rows[0].is_default;
    if (makeDefault && !cur.rows[0].is_default) await client.query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [req.user.id]);
    const { rows } = await client.query(
      `UPDATE addresses SET full_name=$3, phone=$4, line1=$5, line2=$6, city=$7, state=$8, pincode=$9, country=$10, is_default=$11
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [id, req.user.id, a.full_name, a.phone, a.line1, a.line2 || null, a.city, a.state, a.pincode, a.country, makeDefault]
    );
    await client.query('COMMIT');
    res.json({ address: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
});

// DELETE /api/addresses/:id
export const deleteAddress = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING is_default', [
    Number(req.params.id), req.user.id,
  ]);
  if (!result.rowCount) throw new HttpError(404, 'Address not found');
  if (result.rows[0].is_default) {
    await query(
      `UPDATE addresses SET is_default = TRUE
       WHERE id = (SELECT id FROM addresses WHERE user_id = $1 ORDER BY id DESC LIMIT 1)`,
      [req.user.id]
    );
  }
  res.json({ message: 'Address removed' });
});