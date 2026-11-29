# PartCycle

### Giving automotive parts a second life.

## Live Demo

Try PartCycle directly in your browser without installing or configuring
anything.

[Launch PartCycle](https://okanagan-reboot-seven.vercel.app/)

## Overview
PartCycle is an AI-assisted marketplace that connects automotive salvage yards
and private sellers with mechanics and vehicle owners searching for affordable
used replacement parts across the Okanagan. By combining vehicle identification,
AI-assisted inventory creation, and location-based search, PartCycle makes it
easier to sell, discover, and reuse automotive parts.

## Hackathon Theme: Afterlife
Built for BCHacks, PartCycle follows the theme of Afterlife by giving
automotive parts a second life. Instead of allowing usable components to go
to waste, our platform encourages reuse while making vehicle repairs more affordable.

## Key Features

### For Sellers

- **VIN Decoding:** Automatically retrieve vehicle information, such as
  year, make, and model, using a Vehicle Identification Number (VIN).
- **AI-Assisted Inventory:** Generate suggested parts, estimated prices, and
  potential vehicle compatibility.
- **Listing Management:** Review, edit, publish, and manage part listings.
- **Vehicle Valuation:** Compare estimated returns from selling a vehicle
  whole, parting it out, or selling it for scrap.

### For Buyers

- **Vehicle-Based Search:** Find parts based on vehicle year, make, model, and part name.
- **Compatibility Suggestions:** Identify potentially compatible parts.
- **Location-Based Search:** Filter listings by city and search radius, with results sorted by distance.
- **Price and Condition Filters:** Narrow search results based on budget and preferred part condition.

### Platform Features

- **Direct Messaging:** Enable buyers and sellers to communicate directly about part availability, compatibility, and pickup arrangements.
- **User Authentication:** Secure user authentication and account management.
- **Seller Accounts:** Support for private sellers and automotive businesses.
- **Responsive Design:** Responsive desktop and mobile interfaces.
- **Data Security:** Database-level access control through Supabase Row-Level Security (RLS).

> **AI Disclaimer:** AI-generated parts, compatibility suggestions, prices,
> and valuations are estimates, not verified information. Users should
> independently confirm part compatibility and condition before purchasing.

## Technologies Used
- Frontend: Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui
- Backend: Next.js API routes
- Database and Services: Supabase (PostgreSQL, Auth, Storage, Realtime)
- AI: OpenCode Go (`glm-5.3-flash` by default)
- VIN decoding: NHTSA vPIC API
- Maps: Leaflet, OpenStreetMap
- Testing: Vitest
- Deployment: Vercel, Docker

## System Architecture

PartCycle uses a full-stack Next.js architecture, supported by Supabase
and external APIs for vehicle identification, AI-assisted inventory
generation, vehicle valuation, and location-based search.

![PartCycle System Architecture](imgs/PartCycle-Diagram.png)

## Setup and Installation

To run your own instance of PartCycle, you will need to configure
your own Supabase project and OpenCode API credentials.

API keys are not included in this repository for security reasons.

### Prerequisites

- Git
- Node.js 20 or newer
- npm
- A Supabase account and project
- An OpenCode Go API key
- Docker Desktop or Docker Engine (optional)

### 1. Clone the Repository

```bash
git clone https://github.com/IshaanShaffir/Okanagan-Reboot.git
cd Okanagan-Reboot
npm install
```

### 2. Create a Supabase Project

1. Visit [Supabase](https://supabase.com/) and create an account.
2. Create a new Supabase project.
3. Enable the Data API and Row-Level Security (RLS).
4. Disable automatic table grants if prompted.
5. Locate your project URL, project reference, publishable key, and secret key in the project settings.

### 3. Configure Environment Variables

Create a local environment file using the provided template.

For macOS and Linux:

```bash
cp .env.example .env.local
```

For Windows Command Prompt:

```cmd
copy .env.example .env.local
```

Open `.env.local` and configure the required environment variables:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key
OPENCODE_API_KEY=your_opencode_api_key
```

Obtain your OpenCode Go API key from your OpenCode account.

> **Security Note:** Developers must obtain their own credentials.
> Never commit `.env.local` or expose secret API keys in client-side code.

### 4. Set Up the Database

The database schema, security policies, and reference data are defined
in `supabase/migrations/`.

Authenticate with the Supabase CLI and link your Supabase project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```

Apply the database migrations:

```bash
npx supabase db push
```

### 5. Populate the Database (Optional)

Load sample sellers, vehicles, and approximately 600 listings to explore
the marketplace with demonstration data.

```bash
npm run seed:marketplace
```

The seed script only needs to be run once and does nothing if the
database is already seeded.

Optional commands:

- `npm run seed:marketplace -- --dry-run` — Preview the seed operation.
- `npm run seed:marketplace -- --reset` — Reset and reload demo data.

Only use the reset option in a development or demonstration database.

### 6. Start the Application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

If you loaded the optional demo data, try searching for:

- Year: 2015
- Make: Honda
- Model: Civic
- Part: Headlight

### Available Scripts

- `npm run dev` — Start the development server.
- `npm run build` — Create a production build.
- `npm run start` — Serve the production build.
- `npm run lint` — Run ESLint.
- `npm test` — Run automated tests.
- `npm run test:rls` — Check row-level security policies against a temporary PostgreSQL database in Docker (`supabase/rls-tests/`).
- `npm run seed:marketplace` — Load demo sellers, vehicles, and approximately 600 listings into the Supabase project configured in `.env.local`.

### Run with Docker (Optional)

Alternatively, you can run the application in a container using
Docker Desktop or Docker Engine with Compose v2.

Complete steps 1–4 above (and step 5 if you want demo data)
before starting the application container.

```bash
docker compose up
```

Open [http://localhost:3000](http://localhost:3000).

#### Docker Commands

- `docker compose up` — Start the development server.
- `docker compose down` — Stop the development server.
- `docker compose run --rm web npm install <pkg>` — Add a package and update `package.json` and the lockfile.
- `docker compose --profile prod up --build prod` — Build and run the production image at http://localhost:3001.

Your code is mounted into the container, allowing changes to reload automatically.

If dependencies change, rebuild the container:

```bash
docker compose down -v && docker compose up --build
```

## Development Guidelines

Add shadcn/ui components using:

```bash
npx shadcn@latest add <component>
```

Components are added to `src/components/ui/`.

AI assistants should read [AGENTS.md](AGENTS.md) before making changes
to the project.

## Team Members
**Okanagan-Reboot — BCHacks**
- Ishaan Shaffir
- Kaid Silzer-Krueckl
- Denton Manders
- Jessie Beggs
