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
- AI: Anthropic API (Claude); VIN decoding via NHTSA vPIC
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

Add shadcn/ui components with `npx shadcn@latest add <component>`; they land in `src/components/ui/`.

AI assistants: read [AGENTS.md](AGENTS.md) (same as `CLAUDE.md`) first.

# Okanagan-Reboot Team Members
- Ishaan Shaffir
- Kaid Silzer-Krueckl
- Denton Manders
- Jessie Beggs
