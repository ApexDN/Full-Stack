# Deploy EventFlow EMS (Docker, single VPS)

One-host deployment: Caddy (HTTPS) → frontend container + backend (`/api`, `/socket.io`) + MongoDB.
Guideline fit: React frontend, Node backend, MongoDB, Socket.IO WebSockets, distributed containers.

## 1. You create (accounts)
- VPS: Oracle Cloud Always Free (Ampere A1 ARM, Ubuntu) **or** any small Linux VPS.
  In the VCN security list allow **80, 443, 22**.
- Domain: DuckDNS free subdomain (or your domain) → **A record → VPS public IP**.
- Resend: add the domain, copy SPF/DKIM DNS records into DuckDNS/your registrar, wait for **Verified**, create an API key.

## 2. Server setup (on the VPS)
```bash
git clone https://github.com/ApexDN/Full-Stack.git eventflow-ems
cd eventflow-ems
bash scripts/setup-oracle-vps.sh   # installs Docker, opens 80/443, clones/updates
```
Copy `.env.example` → `.env` and fill real values:
```
JWT_SECRET=<long random>
QR_SECRET=<long random>
SITE_ADDRESS=<your-domain>
FRONTEND_URL=https://<your-domain>
RESEND_API_KEY=<your Resend key>
MAIL_FROM=EventFlow EMS <noreply@<your-domain>>
MAIL_MOCK=false
```
Never commit `.env`.

## 3. Deploy
```bash
bash scripts/deploy.sh
docker compose exec backend npm run seed:demo   # first deploy only
```

## 4. Verify
```bash
bash scripts/smoke-hosted.sh https://<your-domain>
```
Checks: frontend 200, demo login, cues, real reminder email dispatch,
task create, finance summary, Socket.IO handshake.

Local Docker test (internal CA cert): `INSECURE=1 bash scripts/smoke-hosted.sh https://localhost`

## Notes
- Only Caddy (80/443) is public in host mode (`docker-compose.host.yml` unpublishes backend/frontend/mongo).
- Mongo data persists in the `mongo-data` volume on the VPS. Back it up before wiping the VM.
- Update: `git pull && bash scripts/deploy.sh`.
