/**
 * PM2 — backend TuTurno (API + worker WhatsApp + scheduler).
 *
 * Puerto API: 4013
 *
 * Uso desde la raíz de este repo (tras `npm ci` + `npm run build`):
 *   pm2 start ecosystem.config.cjs
 *   pm2 save
 */
const path = require('path');

const root = __dirname;

module.exports = {
  apps: [
    {
      name: 'tuturno-api',
      cwd: root,
      script: 'dist/index.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 15,
      min_uptime: '10s',
      max_memory_restart: '800M',
      kill_timeout: 5000,
      env: {
        NODE_ENV: 'production',
        PORT: '4013',
        RUN_CRONS_IN_API: 'false',
        LEGACY_API_ENABLED: 'false',
      },
    },
    {
      name: 'tuturno-worker',
      cwd: root,
      script: 'dist/workers/notificationWorker.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 15,
      min_uptime: '10s',
      max_memory_restart: '600M',
      kill_timeout: 8000,
      env: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'tuturno-scheduler',
      cwd: root,
      script: 'dist/jobs/scheduler.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 15,
      min_uptime: '10s',
      max_memory_restart: '400M',
      kill_timeout: 8000,
      env: {
        NODE_ENV: 'production',
        RUN_CRONS_IN_API: 'false',
        LEGACY_API_ENABLED: 'false',
      },
    },
  ],
};
