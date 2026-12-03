import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login, me, updateProfile, changePassword, forgotPassword, resetPassword } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// rate limiter for auth routes (register, login, forgot-password, reset-password)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again in a few minutes' },
});

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', requireAuth, me);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password/:token', authLimiter, resetPassword);
router.patch('/profile', requireAuth, updateProfile);
router.post('/change-password', requireAuth, authLimiter, changePassword);

export default router;