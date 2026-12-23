import type { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { clearAuthCookies, REFRESH_COOKIE, SESSION_ONLY_COOKIE, setAuthCookies } from '../auth/tokens';

const client = (req: Request) => ({ ip: req.ip, userAgent: req.get('user-agent') });

export const authController = {
  async login(req: Request, res: Response) {
    const { accessToken, refreshToken, userId } = await authService.login(req.body.email, req.body.password, client(req), req.body.adminKey);
    setAuthCookies(res, accessToken, refreshToken, req.body.remember !== false);
    res.json(await authService.profile(userId));
  },
  async refresh(req: Request, res: Response) {
    const { accessToken, refreshToken } = await authService.refresh(req.cookies?.[REFRESH_COOKIE], client(req));
    setAuthCookies(res, accessToken, refreshToken, !req.cookies?.[SESSION_ONLY_COOKIE]);
    res.json({ ok: true });
  },
  async logout(req: Request, res: Response) {
    await authService.logout(req.auth?.sessionId, req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res);
    res.json({ ok: true });
  },
  async me(req: Request, res: Response) {
    res.json(await authService.profile(req.auth!.userId));
  },
  async forgotPassword(req: Request, res: Response) {
    const { devResetUrl } = await authService.forgotPassword(req.body.email);
    res.json({ message: 'If an account exists for this email, a password reset link has been sent.', devResetUrl });
  },
  async resetPassword(req: Request, res: Response) {
    await authService.resetPassword(req.body.token, req.body.password);
    res.json({ message: 'Your password has been reset. Please sign in.' });
  },
  async changePassword(req: Request, res: Response) {
    await authService.changePassword(req.auth!.userId, req.auth!.sessionId, req.body.currentPassword, req.body.newPassword);
    res.json({ message: 'Password updated.' });
  },
};
