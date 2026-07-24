import { z } from 'zod';

export const clientRegisterSchema = z.object({
  nombre: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  telefono: z.string().trim().min(8).max(30),
  password: z.string().min(8).max(72)
    .regex(/[A-Za-z]/, 'Debe contener una letra')
    .regex(/\d/, 'Debe contener un número'),
});

export const clientLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(72),
});

export const clientGoogleSchema = z.object({
  idToken: z.string().min(20),
  telefono: z.string().trim().min(8).max(30).optional(),
});

export const clientRefreshSchema = z.object({ refreshToken: z.string().min(20) });
export const clientTokenSchema = z.object({ token: z.string().min(32).max(200) });
export const clientForgotPasswordSchema = z.object({ email: z.string().email().max(255) });
export const clientResetPasswordSchema = clientTokenSchema.extend({ password: z.string().min(8).max(72) });
