import { query, pool } from '../config/db.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

// GET /api/vehicles                      -> { makes: [...] }
// GET /api/vehicles?make=Hyundai         -> { makes, models: [...] }
// GET /api/vehicles?make=..&model=..     -> { makes, models, years: [{ id, year }] }
// Feeds the three dropdowns (make -> model -> year)
export const listVehicleOptions = asyncHandler(async (req, res) => {
  const make = String(req.query.make || '').trim();
  const model = String(req.query.model || '').trim();

  const makes = (await query('SELECT DISTINCT make FROM vehicles ORDER BY make')).rows.map((r) => r.make);
  const out = { makes };
  if (make) {
    out.models = (await query('SELECT DISTINCT model FROM vehicles WHERE make = $1 ORDER BY model', [make])).rows.map((r) => r.model);
    if (model) {
      out.years = (await query('SELECT id, year FROM vehicles WHERE make = $1 AND model = $2 ORDER BY year DESC', [make, model])).rows;
    }
  }
  res.json(out);
});

// My Garage (logged-in customer)
const MAX_GARAGE = 10;

const garageList = async (userId) =>
  (await query(
    `SELECT v.id, v.make, v.model, v.year, uv.is_active
     FROM user_vehicles uv JOIN vehicles v ON v.id = uv.vehicle_id
     WHERE uv.user_id = $1 ORDER BY uv.is_active DESC, v.make, v.model, v.year DESC`,
    [userId]
  )).rows;

const vehicleIdOf = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid vehicle');
  return id;
};

// GET /api/garage
export const getGarage = asyncHandler(async (req, res) => {
  res.json({ vehicles: await garageList(req.user.id) });
});

// POST /api/garage   { vehicleId }   (the vehicle becomes the active one)
export const addToGarage = asyncHandler(async (req, res) => {
  const vehicleId = vehicleIdOf(req.body.vehicleId);
  const exists = await query('SELECT 1 FROM vehicles WHERE id = $1', [vehicleId]);
  if (!exists.rowCount) throw new HttpError(404, 'Vehicle not found');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const have = await client.query('SELECT vehicle_id FROM user_vehicles WHERE user_id = $1 FOR UPDATE', [req.user.id]);
    if (!have.rows.some((r) => r.vehicle_id === vehicleId) && have.rowCount >= MAX_GARAGE) {
      throw new HttpError(400, `Your garage can hold up to ${MAX_GARAGE} vehicles. Remove one first.`);
    }
    await client.query('UPDATE user_vehicles SET is_active = FALSE WHERE user_id = $1', [req.user.id]);
    await client.query(
      `INSERT INTO user_vehicles (user_id, vehicle_id, is_active) VALUES ($1,$2,TRUE)
       ON CONFLICT (user_id, vehicle_id) DO UPDATE SET is_active = TRUE`,
      [req.user.id, vehicleId]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  res.status(201).json({ vehicles: await garageList(req.user.id) });
});

// PATCH /api/garage/:vehicleId/active
export const setActiveVehicle = asyncHandler(async (req, res) => {
  const vehicleId = vehicleIdOf(req.params.vehicleId);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const own = await client.query('SELECT 1 FROM user_vehicles WHERE user_id = $1 AND vehicle_id = $2', [req.user.id, vehicleId]);
    if (!own.rowCount) throw new HttpError(404, 'Vehicle is not in your garage');
    await client.query('UPDATE user_vehicles SET is_active = (vehicle_id = $2) WHERE user_id = $1', [req.user.id, vehicleId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  res.json({ vehicles: await garageList(req.user.id) });
});

// DELETE /api/garage/:vehicleId  
export const removeFromGarage = asyncHandler(async (req, res) => {
  const vehicleId = vehicleIdOf(req.params.vehicleId);
  await query('DELETE FROM user_vehicles WHERE user_id = $1 AND vehicle_id = $2', [req.user.id, vehicleId]);
  await query(
    `UPDATE user_vehicles SET is_active = TRUE
     WHERE user_id = $1 AND vehicle_id = (SELECT vehicle_id FROM user_vehicles WHERE user_id = $1 ORDER BY vehicle_id LIMIT 1)
       AND NOT EXISTS (SELECT 1 FROM user_vehicles WHERE user_id = $1 AND is_active)`,
    [req.user.id]
  );
  res.json({ vehicles: await garageList(req.user.id) });
});