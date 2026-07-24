import type { Request, Response, NextFunction } from 'express';
import * as service from '../../services/clientAuthService';
import { clientRegisterSchema, clientLoginSchema, clientGoogleSchema, clientRefreshSchema, clientTokenSchema, clientForgotPasswordSchema, clientResetPasswordSchema } from '../../validations/public/clientAuth';

export async function register(req: Request, res: Response, next: NextFunction) {
  try { res.status(201).json({ success: true, data: await service.register(clientRegisterSchema.parse(req.body)) }); }
  catch (error) { next(error); }
}
export async function login(req: Request, res: Response, next: NextFunction) {
  try { const body = clientLoginSchema.parse(req.body); res.json({ success: true, data: await service.login(body.email, body.password) }); }
  catch (error) { next(error); }
}
export async function google(req: Request, res: Response, next: NextFunction) {
  try { const body = clientGoogleSchema.parse(req.body); res.json({ success: true, data: await service.googleLogin(body.idToken, body.telefono) }); }
  catch (error) { next(error); }
}
export async function refresh(req: Request, res: Response, next: NextFunction) {
  try { const body = clientRefreshSchema.parse(req.body); res.json({ success: true, data: await service.refresh(body.refreshToken) }); }
  catch (error) { next(error); }
}
export async function me(req: Request, res: Response, next: NextFunction) {
  try { res.json({ success: true, data: await service.profile(req.clientUser!.clienteId) }); }
  catch (error) { next(error); }
}
export async function verifyEmail(req: Request, res: Response, next: NextFunction) {
  try { res.json({ success: true, data: await service.verifyEmail(clientTokenSchema.parse(req.body).token) }); } catch (error) { next(error); }
}
export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try { res.json({ success: true, data: await service.requestPasswordReset(clientForgotPasswordSchema.parse(req.body).email) }); } catch (error) { next(error); }
}
export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try { const body = clientResetPasswordSchema.parse(req.body); res.json({ success: true, data: await service.resetPassword(body.token, body.password) }); } catch (error) { next(error); }
}
