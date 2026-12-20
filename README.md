# FinGuard

**FinGuard is a full-stack Real-Time Fraud Detection & Transaction Risk Monitoring System.** It evaluates incoming transactions across entity blacklists, configurable PostgreSQL risk rules, and behavioral checks, surfaces suspicious activity in an analyst alert queue, and provides operational dashboards and governance tools.

## Key features

- **Multi-Layer Fraud & Behavioral Risk Engine** — combines instant entity blacklist checks for compromised cards, fraudulent merchants, and suspicious IP addresses with configurable PostgreSQL risk rules for amount thresholds, categories, and locations. Behavioral analysis adds **card velocity detection** (`3+` transactions on the same card within 10 minutes) and **impossible travel detection** (rapid location changes within 30 minutes).
- **Asynchronous Security Email Alerts** — non-blocking Go goroutines using `net/smtp` dispatch HTML blocked-transaction alerts, while secure 15-minute token-based password recovery protects account recovery.
- **Strict Role-Based Access Control (RBAC)** — maintains Separation of Duties between Analyst Operations (`/dashboard`, `/transactions`, `/alerts`, `/analytics`) and Admin Governance (`/admin`, `/admin/users`, `/admin/rules`, `/admin/blacklist`, `/admin/audit`).
- **Live Stream Simulator & Analyst Triage Queue** — optional real-time auto-traffic simulation posts realistic transactions every 5 seconds, while `Pending` and database-persisted `Resolved` queues support transaction inspection and immutable compliance audit logging.
- **Branded PDF Reporting & UI** — `jsPDF` and `jspdf-autotable` provide in-app PDF report preview and download instead of CSV export, consistent **8-row pagination** across tables, and persistent global Light/Dark themes.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Web UI | Next.js 16 (App Router), React 19, TypeScript |
| Styling and reporting | Tailwind CSS, Recharts, Lucide icons, `jsPDF`, `jspdf-autotable` |
| Authentication | NextAuth.js Credentials provider with JWT sessions |
| API proxy | Next.js Route Handlers |
| REST API and risk engine | Go `net/http` |
| Backend notifications | Go goroutines, `net/smtp` |
| Database access | `pgx/v5` |
| Data store and local infrastructure | PostgreSQL, Docker Compose |

## System architecture

```mermaid
flowchart LR
    Browser[Analyst or Admin] --> UI[Next.js UI]
    UI --> Proxy[Next.js API Proxy]
    Proxy --> API[Go REST API and Risk Engine]
    API --> DB[(PostgreSQL)]
    DB --> API
    API --> Proxy
    Proxy --> UI
```

The browser uses same-origin Next.js API routes. The server-side proxy forwards requests to Go, while the Go admin middleware verifies the configured server-to-server key and checks the caller's current database role. Keep `ADMIN_API_KEY` server-side; never expose it through a `NEXT_PUBLIC_*` variable.

## Local setup

### Prerequisites

- Node.js 20.9 or later and npm
- Go version supported by `backend/go.mod`
- Docker Engine with Docker Compose, or a PostgreSQL server

### 1. Start PostgreSQL

Create a root `.env` file and set a local database password:

```dotenv
POSTGRES_PASSWORD=replace-with-a-strong-local-password
```

Then start PostgreSQL from the repository root:

```bash
docker compose up -d
```

The database is available at `localhost:5432` as user `postgres`, database `finguard`. The Go API creates and updates the schema when it starts.

### 2. Configure and run the Go API

Create `backend/.env`:

```dotenv
DB_URL=postgres://postgres:replace-with-a-strong-local-password@localhost:5432/finguard?sslmode=disable
ADMIN_API_KEY=replace-with-a-long-random-secret
SMTP_EMAIL=
SMTP_PASSWORD=
```

Generate a secret for `ADMIN_API_KEY`, then configure the **same value** in the frontend environment:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start the API in its own terminal:

```bash
cd backend
go mod download
go run ./cmd/server
```

The API listens on `http://localhost:8080`.

### 3. Configure and run the web application

Create `frontend/.env.local`:

```dotenv
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=replace-with-a-separate-long-random-secret
BACKEND_URL=http://localhost:8080
ADMIN_API_KEY=the-same-secret-configured-for-the-backend
```

Use an independent value for `NEXTAUTH_SECRET`. Install dependencies and run the frontend in another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Create an administrator

Public registration creates an `ANALYST` account. Sign up through the application, then promote the intended first administrator using a trusted database session:

```sql
UPDATE users
SET role = 'ADMIN', updated_at = NOW()
WHERE email = 'admin@example.com';
```

Sign out and back in to refresh the account's role in its session. Do not expose database access or the admin key to browser clients.

### Useful commands

| Directory | Command | Purpose |
| --- | --- | --- |
| `frontend` | `npm run dev` | Start the development server |
| `frontend` | `npm run build` | Create the production build |
| `frontend` | `npm run start` | Serve the production build |
| `frontend` | `npm run lint` | Run ESLint |
| `backend` | `go test ./...` | Run Go tests |
| `backend` | `go vet ./...` | Run Go static analysis |
| `backend` | `go build ./cmd/server` | Build the Go API |

## REST API

The Go REST API listens on port `8080`. All listed endpoints are proxied by the Next.js app where required. Administrator endpoints require an authenticated admin session through the frontend proxy and independent Go-side admin-key and database-role checks.

| Area | Method | Endpoint | Purpose |
| --- | --- | --- | --- |
| Auth | `POST` | `/api/signup` | Register an analyst account |
| Auth | `POST` | `/api/login` | Authenticate credentials |
| Auth | `POST` | `/api/forgot-password` | Request a password reset |
| Auth | `POST` | `/api/reset-password` | Set a password using a reset token |
| Auth | `GET` | `/api/profile` | Read the current profile |
| Auth | `PUT` | `/api/profile/edit` | Update profile details |
| Transactions | `GET` | `/api/transactions` | List and filter transactions using the standard 8-row pagination (`limit=8`, `offset`) and generate a branded PDF report preview/export |
| Transactions | `POST` | `/api/transactions` | Submit a transaction for risk evaluation |
| Transactions | `GET` | `/api/transactions/{id}` | Read transaction details and review history |
| Transactions | `PUT` | `/api/transactions/{id}/review` | Review a transaction and append an audit entry |
| Alerts | `GET` | `/api/alerts` | List flagged and blocked transactions |
| Analytics | `GET` | `/api/analytics` | Retrieve transaction KPIs and risk analytics |
| Admin | `GET` | `/api/admin/rules` | List risk rules ordered by ID |
| Admin | `POST` | `/api/admin/rules` | Create a risk rule |
| Admin | `PUT` | `/api/admin/rules/{id}` | Update a rule's threshold, score, or enabled state |
| Admin | `DELETE` | `/api/admin/rules/{id}` | Delete a risk rule |
| Admin | `GET` | `/api/admin/blacklist` | List all permanently blocked cards, merchants, and IP addresses |
| Admin | `POST` | `/api/admin/blacklist` | Add a card, merchant, or IP address to the blacklist |
| Admin | `DELETE` | `/api/admin/blacklist/{id}` | Remove an entity from the blacklist |
| Admin | `GET` | `/api/admin/users` | List registered users without password hashes |
| Admin | `POST` | `/api/admin/users` | Create a user |
| Admin | `PUT` | `/api/admin/users/{id}` | Update user details |
| Admin | `PUT` | `/api/admin/users/{id}/role` | Promote or demote a user |
| Admin | `DELETE` | `/api/admin/users/{id}` | Delete a user |
| Admin | `GET` | `/api/admin/audit-log` | Read recent transaction audit entries |
| Admin | `GET` | `/api/admin/audit-logs` | List immutable compliance audit logs with filtering support |

Transaction listing accepts `status`, `range`, `search`, `limit`, `offset`, `sort`, and `direction` query parameters. Analyst and Admin table views use a consistent **8-row (`ITEMS_PER_PAGE = 8`)** standard; responses include matching items, totals, and status counts for paginated views. Transaction reports are previewed as branded PDFs in-app before download.

## Security and operations

- Keep environment files out of version control and use unique, high-entropy values for `NEXTAUTH_SECRET` and `ADMIN_API_KEY`.
- Public sign-up cannot assign administrator privileges. Protect the initial role promotion through trusted database access.
- Use HTTPS, managed secret storage, least-privilege database credentials, encrypted backups, monitoring, and tested restore procedures in deployed environments.
- Restrict direct network access to the Go service and configure trusted origins, TLS termination, SMTP, log retention, and operational alerting for your deployment.
- The Compose configuration is intended for local development; review network exposure, database settings, CORS origins, and service URLs for your deployment.

## License

See [LICENSE](LICENSE). The license restricts commercial use and distribution.
