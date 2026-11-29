# PartCycle - BCHacks Project
### Giving automotive parts a second life.

## Overview

PartCycle connects salvage yards with mechanics and vehicle
owners searching for affordable replacement parts. Our platform
uses AI-assisted inventory creation and vehicle identification
to make used automotive parts easier to discover.

## Hackathon Theme: Afterlife
PartCycle gives discarded automotive parts a second life by
encouraging reuse, reducing automotive waste, and making
vehicle repairs more affordable.

## Technologies Used
- Frontend: Next.js (App Router) + TypeScript, Tailwind CSS, shadcn/ui
- Backend: Next.js API routes, Supabase (Postgres, Auth, Storage, Realtime)
- AI: OpenCode Go (`glm-5.3-flash` by default); VIN decoding via NHTSA vPIC
- Maps: Leaflet + OpenStreetMap
- Hosting: Vercel

## Setup and Installation

Requires Node.js 20 or newer and npm.

```bash
git clone https://github.com/IshaanShaffir/Okanagan-Reboot.git
cd Okanagan-Reboot
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev
```

Open http://localhost:3000.

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run test:rls` | Check row-level security policies against a throwaway Postgres in Docker (`supabase/rls-tests/`) |
| `npm run seed:marketplace` | Load demo sellers, vehicles and ~600 listings into the Supabase project in `.env.local` — run once; does nothing if already seeded. `-- --dry-run` previews, `-- --reset` wipes and reloads |

Add shadcn/ui components with `npx shadcn@latest add <component>`; they land in `src/components/ui/`.

### Run with Docker (optional)

If you'd rather not install Node, you can run everything in Docker instead (Docker Desktop or Docker Engine with Compose v2).

```bash
cp .env.example .env.local   # then fill in the keys
docker compose up            # dev server with hot reload → http://localhost:3000
```

| Command | What it does |
|---|---|
| `docker compose up` | Start the dev server |
| `docker compose down` | Stop it |
| `docker compose run --rm web npm install <pkg>` | Add a package (updates `package.json` and the lockfile) |
| `docker compose --profile prod up --build prod` | Build and run the production image → http://localhost:3001 |

Your code is mounted into the container, so edits reload live. Docker Desktop doesn't pass file events into containers, so `docker-compose.yml` turns on file polling (`NEXT_POLL_INTERVAL_MS`) to keep hot reload and new files working. On native Docker Engine you can set it to `""` to save CPU. After pulling changes to `package.json` (someone added a package), reset the container's `node_modules`: `docker compose down -v && docker compose up --build`.

AI assistants: read [AGENTS.md](AGENTS.md) first.

# Okanagan-Reboot Team Members
- Ishaan Shaffir
- Kaid Silzer-Krueckl
- Denton Manders
- Jessie Beggs
