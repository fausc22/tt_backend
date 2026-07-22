# Deploy backend (VPS + PM2)

Repo standalone: este directorio **es** la raíz del proyecto (`npm ci`, `npm run build`, PM2).

Requisitos: **Node 20–24** (recomendado 24), MySQL, PM2, reverse proxy (Caddy/Nginx).

## Primera instalación

```bash
# Node 24 (nvm)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 24
nvm use 24
node -v   # v24.x

# App
sudo mkdir -p /opt/tt /srv/tuturno-data/uploads /srv/tuturno-data/baileys
sudo chown -R "$USER":"$USER" /opt/tt /srv/tuturno-data
cd /opt/tt
git clone git@github.com:fausc22/tt_backend.git .
cp .env.example .env
# editar .env (DB, JWT, CORS, UPLOADS_PATH, BAILEYS_AUTH_PATH, etc.)

npm ci
npm run build
# Primera vez (schema control-plane vacío):
npm run setup:admin
npm run seed:super
npm run migrate:apply

npm i -g pm2
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

En `.env` de producción:

```env
UPLOADS_PATH=/srv/tuturno-data/uploads
BAILEYS_AUTH_PATH=/srv/tuturno-data/baileys
RUN_CRONS_IN_API=false
LEGACY_API_ENABLED=false
```

## Update (cada deploy)

```bash
cd /opt/tt
git pull
npm ci
npm run build
npm run migrate:apply
pm2 reload ecosystem.config.cjs
# o: pm2 restart tuturno-api tuturno-worker tuturno-scheduler
```

## Health

```bash
curl -sS http://127.0.0.1:4013/health/live
curl -sS http://127.0.0.1:4013/health/ready
pm2 status
pm2 logs tuturno-api --lines 50
```

## Proxy

Exponer solo la API (4013) como `https://api.tudominio.com`. Frontends van en Vercel.

## No usar

- `npm run build -w backend` → era del monorepo; acá es `npm run build`
- Node 18
- `npm install` en prod salvo emergencia (preferí `npm ci` con lock sincronizado)
