import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';
import { signToken } from '../utils/token.js';
import { sendPasswordReset } from '../services/mailer.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// only these fields are ever sent to the browser 
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || '' });

function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters');
  }
  if (password.length > 72) throw new HttpError(400, 'Password is too long (max 72 characters)');
}

// POST /api/auth/register
export const register = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const { password } = req.body;

  if (name.length < 2) throw new HttpError(400, 'Please enter your name');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email');
  checkPassword(password);

  const exists = await query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists.rowCount) throw new HttpError(409, 'An account with this email already exists');

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'customer') RETURNING id, name, email, role, phone`,
    [name, email, hash]
  );
  const user = rows[0];
  res.status(201).json({ user: publicUser(user), token: signToken(user) });
});

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Invalid email or password');

  res.json({ user: publicUser(user), token: signToken(user) });
});

// GET /api/auth/me 
export const me = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT id, name, email, role, phone FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new HttpError(401, 'Account no longer exists');
  res.json({ user: publicUser(rows[0]) });
});

// PATCH /api/auth/profile  { name, phone }  (email and role can never be changed here)
export const updateProfile = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').trim();
  if (name.length < 2) throw new HttpError(400, 'Please enter your name');
  if (name.length > 100) throw new HttpError(400, 'Name is too long (max 100 characters)');
  if (phone && !/^[0-9+\-\s]{10,15}$/.test(phone)) throw new HttpError(400, 'Please enter a valid phone number');

  const { rows } = await query(
    'UPDATE users SET name = $2, phone = $3 WHERE id = $1 RETURNING id, name, email, role, phone',
    [req.user.id, name, phone || null]
  );
  if (!rows[0]) throw new HttpError(401, 'Account no longer exists');
  res.json({ user: publicUser(rows[0]) });
});

// POST /api/auth/change-password  { currentPassword, newPassword }
export const changePassword = asyncHandler(async (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const { newPassword } = req.body;
  checkPassword(newPassword);

  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new HttpError(401, 'Account no longer exists');
  // A stolen browser session alone must not be enough to take over the account, so the old password is required
  if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    throw new HttpError(400, 'Your current password is not correct');
  }
  if (newPassword === currentPassword) throw new HttpError(400, 'Choose a password different from the current one');

  await query('UPDATE users SET password_hash = $2 WHERE id = $1', [req.user.id, await bcrypt.hash(newPassword, 10)]);
  await query('UPDATE password_resets SET used = TRUE WHERE user_id = $1 AND used = FALSE', [req.user.id]); // old reset links die too
  res.json({ message: 'Password changed' });
});

// POST /api/auth/forgot-password
export const forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const message = 'If an account exists for that email, a reset link has been sent.';

  const { rows } = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (rows[0]) {
    const token = crypto.randomBytes(32).toString('hex');
    await query('UPDATE password_resets SET used = TRUE WHERE user_id = $1 AND used = FALSE', [rows[0].id]);
    await query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [rows[0].id, sha256(token)] // only the hash is stored
    );
    const link = `${env.clientUrls[0]}/reset-password/${token}`;
    sendPasswordReset(email, link);
  }
  res.json({ message });
});

// POST /api/auth/reset-password/:token
export const resetPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;
  checkPassword(password);

  const { rows } = await query(
    `SELECT id, user_id FROM password_resets
     WHERE token_hash = $1 AND used = FALSE AND expires_at > NOW()`,
    [sha256(req.params.token)]
  );
  if (!rows[0]) throw new HttpError(400, 'This reset link is invalid or has expired');

  const hash = await bcrypt.hash(password, 10);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, rows[0].user_id]);
  await query('UPDATE password_resets SET used = TRUE WHERE user_id = $1', [rows[0].user_id]);
  res.json({ message: 'Password updated. You can now log in.' });
});