import { verifyToken } from '../utils/token.js';
import { HttpError } from '../utils/asyncHandler.js';

// requires a valid "Authorization: Bearer <token>" header; Sets req.user = { id, role }
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in to continue'));
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(new HttpError(401, 'Session expired, please log in again'));
  }
}

// Use AFTER requireAuth
export function adminOnly(req, _res, next) {
  if (req.user?.role !== 'admin') return next(new HttpError(403, 'Admin access only'));
  next();
}
