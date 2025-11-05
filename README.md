
# Not QuickBooks Invoicing App

This is a Next.js-based invoicing app with authentication, client/invoice management, PDF generation, and Docker support.

## Folder Structure

```
app/                # Next.js app router pages and API routes
components/         # Reusable UI components (shadcn/ui)
hooks/              # Custom React hooks
lib/                # Utility libraries (auth, db, logger, etc.)
logs/               # Application logs
prisma/             # Prisma schema and seed scripts
public/             # Static assets
services/           # Business logic/services
workers/            # PDF worker scripts
types/              # TypeScript types
```

## Installation & Setup

1. **Clone the repository**
	```bash
	git clone <repo-url>
	cd invoicing
	```
2. **Install dependencies**
	```bash
	npm install
	```
3. **Configure environment variables**
	- Copy `env.example` to `.env` and fill in your values:
	  ```bash
	  cp env.example .env
	  ```
4. **Set up the database**
	- Make sure your database is running and `DATABASE_URL` is set in `.env`.
	- Run Prisma migrations:
	  ```bash
	  npx prisma migrate deploy
	  npx prisma generate
	  ```
5. **Start the development server**
	```bash
	npm run dev
	```

## Docker & Production

- To build and run with Docker:
  ```bash
  npm run docker:build
  npm run docker:up
  ```
- To stop containers:
  ```bash
  npm run docker:down
  ```

## Environment Variables

See `env.example` for required environment variables.

## Learn More

Refer to the Next.js documentation for advanced usage and deployment options.
