# MENA MENTOR

A multi-portal digital product designed to end-to-end automate the process of business formation, compliance management, and ongoing consultancy services in the United Arab Emirates.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15 + TypeScript + Tailwind CSS |
| Mobile (Phase 2) | Flutter |
| Backend | FastAPI (Python) |
| Database | PostgreSQL |
| Cache | Redis |
| Storage | S3-compatible (UAE-region) |
| Search | Typesense |
| CI/CD | GitHub Actions |
| Deployment | Vercel (FE) + Hetzner VPS (BE) |

## Getting Started

### Prerequisites

- Node.js 20+
- Python 3.11+
- Docker & Docker Compose

### Installation

1. Clone the repository:
```bash
git clone git@github.com:org/mena-mentor.git
cd mena-mentor
```

2. Install dependencies:
```bash
npm install
cd packages/backend && pip install -r requirements.txt
```

3. Start infrastructure:
```bash
docker-compose up -d postgres redis
```

4. Run database migrations:
```bash
cd packages/backend
alembic upgrade head
```

5. Start development servers:
```bash
npm run dev
```

The frontend will be available at `http://localhost:3001` and the backend at `http://localhost:8001`.

## Project Structure

```
mena-mentor/
├── apps/
│   └── web/                    # Next.js frontend
├── packages/
│   ├── backend/                # FastAPI backend
│   └── shared/                 # Shared types
├── infrastructure/
│   └── docker/                 # Docker configurations
├── .github/
│   └── workflows/              # CI/CD pipelines
├── docker-compose.yml          # Local development
└── turbo.json                  # Turborepo config
```

## API Documentation

Once the backend is running, visit:
- Swagger UI: `http://localhost:8001/docs`
- ReDoc: `http://localhost:8001/redoc`

## Development

### Branch Strategy

- `main` - Production
- `develop` - Integration
- `feature/*` - Feature branches
- `fix/*` - Bug fixes
- `hotfix/*` - Critical fixes

### Commit Convention

```
feat(scope): description
fix(scope): description
docs(scope): description
```

## License

Confidential - All rights reserved.
