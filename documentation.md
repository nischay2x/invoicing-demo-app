# Not QuickBooks Invoicing App Documentation

## API Documentation

### Authentication
- `POST /api/auth/signup` — Register a new user
- `POST /api/auth/login` — Login and receive JWT/session
- `POST /api/auth/logout` — Logout user
- `POST /api/auth/forgot-password` — Request password reset
- `POST /api/auth/reset-password` — Reset password with token
- `GET /api/auth/me` — Get current user info
- `POST /api/auth/change-password` — Change password

### Clients
- `GET /api/clients` — List all clients
- `POST /api/clients` — Create a new client
- `GET /api/clients/:id` — Get client details
- `PUT /api/clients/:id` — Update client
- `DELETE /api/clients/:id` — Delete client
- `POST /api/clients/bulk` — Bulk create clients

### Invoices
- `GET /api/invoices` — List all invoices
- `POST /api/invoices` — Create a new invoice
- `GET /api/invoices/:id` — Get invoice details
- `PUT /api/invoices/:id` — Update invoice
- `DELETE /api/invoices/:id` — Delete invoice
- `GET /api/invoices/stats` — Invoice statistics

### PDF
- `POST /api/pdf` — Generate invoice PDF

### Health
- `GET /api/health` — Health check endpoint

## Notes
- All endpoints are under `/api/` and follow REST conventions.
- Authentication endpoints use JWT/session (NextAuth).
- All requests and responses are JSON.
- See source code in `app/api/` for request/response details and validation schemas.

## References
- [Next.js API Routes](https://nextjs.org/docs/app/building-your-application/routing/api-routes)
- [Prisma ORM](https://www.prisma.io/docs)
