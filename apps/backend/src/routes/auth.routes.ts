import { Router } from 'express';
import { authController as c } from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/authenticate';
import { loginLimiter } from '../middleware/security';
import { changePasswordSchema, forgotPasswordSchema, loginSchema, resetPasswordSchema } from '../validators/auth.schemas';

export const authRoutes = Router();

authRoutes.post('/login', loginLimiter, validate(loginSchema), c.login);
authRoutes.post('/refresh', c.refresh);
authRoutes.post('/logout', async (req, res) => {
  try {
    await authenticate(req, res, () => undefined);
  } catch {
    req.auth = undefined;
  }
  return c.logout(req, res);
});
authRoutes.get('/me', authenticate, c.me);
authRoutes.post('/forgot-password', loginLimiter, validate(forgotPasswordSchema), c.forgotPassword);
authRoutes.post('/reset-password', loginLimiter, validate(resetPasswordSchema), c.resetPassword);
authRoutes.post('/change-password', authenticate, validate(changePasswordSchema), c.changePassword);
