# FinGuard

A personal finance management application built with **Next.js** (frontend) and **Go** (backend) that helps you track your income, expenses, transactions, and analytics. This project was created for learning full-stack development and is not intended for production use with real financial data.

> **Note:** Account balances and transaction data are not encrypted as this is a learning project. While you can use this application locally or with a self-hosted PostgreSQL database for personal usage, please be aware of the security limitations. If you choose to use it with real financial information, do so at your own risk and consider implementing additional security measures.

## Features

- **Dashboard**: Overview of financial data with recent transactions and summary cards
- **Transactions**: Manage and view your financial transactions
- **Analytics**: View financial analytics and reports
- **Profile & Settings**: Manage user information, change currency and theme preferences
- **Authentication**: Sign up, sign in, forgot password, and reset password functionality
- **Dark Mode**: Fully supported with toggle functionality
- **Admin Panel**: Administrative interface for app management

## Tech Stack

### Frontend
- **Framework**: Next.js 16, React 19, TypeScript
- **Styling**: Tailwind CSS v4
- **Icons**: Heroicons, Lucide React, React Icons
- **Authentication**: NextAuth.js v4
- **Notifications**: nextjs-toast-notify
- **Loading States**: react-loading-skeleton

### Backend
- **Language**: Go
- **Database Driver**: pgx v5 (PostgreSQL)
- **Environment Config**: godotenv
- **Password Hashing**: golang.org/x/crypto

### Infrastructure
- **Database**: PostgreSQL 17 (via Docker)
- **Containerization**: Docker & Docker Compose

## Getting Started

### Prerequisites

- Node.js (v18+)
- npm or yarn
- Go (v1.21+)
- Docker & Docker Compose (for PostgreSQL)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/finguard.git
   cd finguard
   ```

2. Start the PostgreSQL database with Docker:
   ```bash
   docker-compose up -d
   ```

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create a `.env` file in the `backend/` directory:
   ```
   DB_URL=postgres://postgres:your_password@localhost:5432/finguard
   NEXTAUTH_SECRET=your_nextauth_secret
   NEXTAUTH_URL=http://localhost:3000
   ```

3. Install Go dependencies:
   ```bash
   go mod tidy
   ```

4. Run the backend server:
   ```bash
   go run cmd/main.go
   ```

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   # or
   yarn
   ```

3. Create a `.env.local` file in the `frontend/` directory:
   ```
   NEXTAUTH_SECRET=your_nextauth_secret
   NEXTAUTH_URL=http://localhost:3000
   ```

4. Run the development server:
   ```bash
   npm run dev
   # or
   yarn dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser to see the application.

### Setting up PostgreSQL with Docker

The project includes a `docker-compose.yml` for easy local database setup:

```yaml
services:
  postgres:
    image: postgres:17
    container_name: finguard_postgres
    ports:
      - "5432:5432"
```

Run the following to start/stop:
```bash
# Start
docker-compose up -d

# Stop
docker-compose down
```

## Project Structure

```
finguard/
├── backend/                    # Go backend API
│   ├── cmd/
│   │   └── main.go             # Application entry point
│   ├── internal/
│   │   ├── database/           # DB connection and migrations
│   │   ├── handlers/           # HTTP request handlers
│   │   │   ├── auth.go         # Authentication handlers
│   │   │   └── profile.go      # Profile handlers
│   │   └── models/             # Data models
│   │       └── models.go
│   ├── go.mod
│   ├── go.sum
│   └── .env                    # Backend environment variables
│
├── frontend/                   # Next.js frontend
│   ├── src/
│   │   ├── app/                # Next.js App Router
│   │   │   ├── (dashboard)/    # Dashboard layout group
│   │   │   │   ├── dashboard/  # Dashboard page
│   │   │   │   ├── transactions/ # Transactions page
│   │   │   │   ├── analytics/  # Analytics page
│   │   │   │   └── profile/    # User profile & settings
│   │   │   ├── admin/          # Admin panel pages
│   │   │   ├── api/            # Next.js API routes
│   │   │   │   └── auth/       # NextAuth.js endpoints
│   │   │   ├── auth/           # Authentication pages
│   │   │   │   ├── signin/
│   │   │   │   ├── signup/
│   │   │   │   ├── forgot-password/
│   │   │   │   └── reset-password/
│   │   │   ├── layout.tsx      # Root layout
│   │   │   ├── page.tsx        # Home/redirect page
│   │   │   └── providers.tsx   # Context providers
│   │   ├── components/         # Reusable UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Input.tsx
│   │   │   └── Navigation.tsx
│   │   ├── hooks/              # Custom React hooks
│   │   ├── lib/                # Utility libraries
│   │   └── types/              # TypeScript interfaces and types
│   ├── public/                 # Static assets
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.local              # Frontend environment variables
│
└── docker-compose.yml          # PostgreSQL Docker setup
```

## Customization

- **Theme**: Toggle between light and dark mode from the profile settings
- **Currency**: Currency preferences can be changed in the user profile settings

## Deployment

### Frontend — Vercel

1. Push your code to a Git repository
2. Import the project in [Vercel](https://vercel.com/)
3. Set the root directory to `frontend`
4. Add the required environment variables
5. Deploy

### Backend — Any Go-compatible host

Build the binary and deploy to your preferred platform (Render, Railway, Fly.io, etc.):
```bash
cd backend
go build -o finguard ./cmd/main.go
./finguard
```

## License

[Custom License](LICENSE) - Personal use only. Commercial use and distribution are not permitted.
