# Full-Stack (EventFlow EMS)

Full-stack Event Management System — PUSL3120 group project.

## Stack
React + Vite · Node.js/Express · MongoDB · Socket.IO · JWT/bcrypt · node-cron/Nodemailer · Docker Compose · GitHub Actions · Jest/Supertest

## Team setup (shared Atlas database)
The leader shares the full `MONGO_URI` **privately** (never on GitHub).
Each member creates their own local `.env` (gitignored — never commit it):

```bash
cd backend
cp .env.example .env
# then set MONGO_URI in .env to the private Atlas URI sent by the leader:
# MONGO_URI=mongodb+srv://<username>:<password>@<cluster-host>/eventflow_ems?retryWrites=true&w=majority
npm install
npm run dev
```

## Run backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

## Foundation (Dulan)
- Auth/RBAC, API contract, Docker/CI, Stage Cue scheduler + email reminders.
- See `API_CONTRACT.md` for routes and socket events.
