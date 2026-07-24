import nodemailer from 'nodemailer';
import logger from '../config/logger';
import axios from 'axios';
import { getEnv } from '../config/env';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

let transporter: nodemailer.Transporter | null = null;

function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter(): nodemailer.Transporter | null {
  if (!isSmtpConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const env = getEnv();
  const provider = env.EMAIL_PROVIDER === 'log' && isSmtpConfigured() ? 'smtp' : env.EMAIL_PROVIDER;
  if (provider === 'resend') {
    if (!env.RESEND_API_KEY || !env.RESEND_FROM) {
      throw new Error('Resend seleccionado pero faltan RESEND_API_KEY/RESEND_FROM');
    }
    await axios.post('https://api.resend.com/emails', {
      from: env.RESEND_FROM, to: [input.to], subject: input.subject, html: input.html,
    }, { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` }, timeout: 10_000 });
    logger.info('emailService: enviado', { provider: 'resend', to: input.to, subject: input.subject });
    return;
  }
  const from = process.env.SMTP_FROM || 'TuTurno <noreply@tuturno.local>';
  const transport = provider === 'smtp' ? getTransporter() : null;

  if (!transport) {
    logger.info('emailService (log-only): sin SMTP configurado', {
      to: input.to,
      subject: input.subject,
      htmlLength: input.html.length,
    });
    return;
  }

  await transport.sendMail({
    from,
    to: input.to,
    subject: input.subject,
    html: input.html,
  });

  logger.info('emailService: enviado', { to: input.to, subject: input.subject });
}
