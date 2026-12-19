# TaskFlow — To-Do List Management System with Automated CI/CD Pipeline

A full-stack To-Do and Task Management web application (**React + Vite + Tailwind CSS + Express + Mongoose/MongoDB + JWT/bcrypt**) paired with a **9-stage Jenkins, Docker, Trivy, Docker Hub, and Uptime Kuma CI/CD pipeline** included in the repository. The Jenkinsfile supports both Windows (`bat`) and Linux (`sh`) Jenkins agents.

The CI/CD automation runs behind the scenes in your DevOps toolchain (not inside the app UI), keeping the user-facing web app clean and focused on task management.

---

## 1. Local Setup with MongoDB Compass

### Prerequisites
- Node.js 20+ (Node 22 recommended)
- MongoDB Community Server running locally (`127.0.0.1:27017`)
- MongoDB Compass installed on your laptop

### Steps
1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Create your `.env` file**
   ```bash
   cp .env.example .env
   ```
   The default connection string already points directly to your local MongoDB instance:
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/taskflow
   ```
   Optional: generate a persistent JWT secret:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
3. **Start the application**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.
4. **Inspect your data in MongoDB Compass**
   - Open MongoDB Compass and connect to:
     ```
     mongodb://127.0.0.1:27017
     ```
   - Register a user in TaskFlow and add a task.
   - Refresh Compass to see the **`taskflow`** database with two indexed collections:
     - `users` (`userId`, `name`, `email`, `passwordHash`, `categories`, `createdAt`, `updatedAt`)
     - `tasks` (`taskId`, `userId`, `title`, `description`, `category`, `priority`, `status`, `dueDate`, `createdAt`, `updatedAt`)

> **Health Check Verification**: Visit `http://localhost:3000/api/health` to confirm `"mongoConnected": true` and `"driver": "mongodb-mongoose"`.

---

## 2. Project Structure

```text
├── src/
│   ├── components/
│   │   ├── AuthScreen.tsx        # Sign up / Sign in
│   │   ├── DashboardView.tsx     # KPIs & Recharts analytics
│   │   ├── TasksWorkspace.tsx    # List table, Kanban board + Mini Calendar, Calendar view
│   │   ├── RemindersView.tsx     # Overdue, Due Today, High Priority quick actions
│   │   ├── ProfileView.tsx       # Profile, password, theme, custom categories
│   │   ├── TaskModal.tsx         # Create / Edit task modal
│   │   └── ConfirmDialog.tsx     # Inline confirmation dialog
│   ├── api.ts                    # Typed REST API client (in-memory JWT)
│   ├── types.ts                  # Shared TypeScript interfaces
│   ├── index.css                 # Tailwind v4 + light/dark tokens
│   └── App.tsx                   # Sidebar + Top bar workspace shell
├── server/
│   ├── models/
│   │   ├── User.ts               # Mongoose User schema
│   │   └── Task.ts               # Mongoose Task schema + compound indexes
│   ├── auth.ts                   # bcrypt hashing & JWT Bearer middleware
│   ├── db.ts                     # Local MongoDB connector + preview fallback
│   ├── routes.ts                 # REST API routes (/api/auth, /api/tasks, /api/health)
│   └── validation.ts             # Zod input validation schemas
├── server.ts                     # Express + Vite server entry point
├── devops/
│   ├── Dockerfile.backend        # Multi-stage non-root Node.js Alpine image
│   ├── Dockerfile.frontend       # Multi-stage unprivileged Nginx Alpine image
│   ├── nginx.conf                # Reverse proxy (/api -> backend:3000) & /healthz
│   ├── backend-mongo/db.js       # Standalone Mongoose reference schema
│   └── tests/api.test.js         # Node.js built-in test suite
├── Jenkinsfile                   # Declarative 9-stage CI/CD pipeline
├── docker-compose.yml            # Memory-tuned stack (MongoDB + Backend + Frontend + Uptime Kuma)
├── .trivyignore                  # Vulnerability exception policy template
├── .dockerignore                 # Excludes secrets & node_modules from builds
├── .env.example                  # Environment variable template
└── README.md
```

---

## 3. Automated Multi-Stage CI/CD Pipeline (Background DevOps)

The repository includes a complete declarative `Jenkinsfile` automating:

1. **Source Code Checkout** — Triggered automatically by a GitHub webhook on push to `main`.
2. **Dependency Installation** — Reproducible `npm install --no-audit --no-fund`.
3. **Automated Testing & Typecheck** — Runs `npm run lint` (`tsc --noEmit`), the built-in Node.js test runner (`npm test`), and the Vite production build. The included tests validate key API routes and deployment configuration. No `package-lock.json` is required; the repository currently includes `bun.lock`, so the Jenkins pipeline and Dockerfiles use `npm install` rather than `npm ci`.
4. **Trivy Security Scan (Source & Deps)** — Scans code, dependencies, configs, and secrets (`HIGH,CRITICAL`, `--exit-code 1`).
5. **Docker Image Build** — Builds multi-stage Alpine images for backend and frontend.
6. **Trivy Image Vulnerability Scan** — Scans generated Docker images before publishing.
7. **Push Images to Docker Hub** — Authenticates via Jenkins credentials (`dockerhub-credentials`) and pushes versioned tags.
8. **Automated Deployment** — Rolls out `docker-compose.yml` using Jenkins secret `.env` file (`taskflow-prod-env`) and named persistent volumes.
9. **Post-Deployment Verification** — Polls `/api/health`, `/api/ready`, and frontend HTTP status.

### Running with Docker Compose (Tuned for 8 GB RAM Windows 11)
```bash
cp .env.example .env
# Edit .env with strong passwords and MONGODB_URI for Compose
docker compose up -d --build
```
- **Frontend**: `http://localhost:8080`
- **Backend API & Health**: `http://localhost:3000/api/health`
- **Uptime Kuma**: `http://localhost:3001` (add HTTP monitors for `http://frontend:8080/healthz` and `http://backend:3000/api/health`)

### Jenkins Credentials Required
| Credential ID | Type | Purpose |
|---|---|---|
| `dockerhub-namespace` | Secret text | Your Docker Hub username |
| `dockerhub-credentials` | Username with password | Docker Hub access token for pushing images |
| `taskflow-prod-env` | Secret file | Production `.env` injected only during deploy |

---

## 4. Security Practices Included
- Passwords hashed with `bcryptjs` (cost factor 10); `passwordHash` excluded from queries by default.
- Server-verified JWT tokens held in JavaScript memory (never saved to `localStorage`/`sessionStorage`).
- Strict per-user ownership checks on every task and category endpoint.
- Zod input validation preventing invalid payloads and NoSQL operator injection.
- `.env` and `data/` excluded from Git via `.gitignore` and Docker contexts via `.dockerignore`.
- Trivy scanning in both filesystem and Docker image stages.
- Non-root runtime users in both backend and frontend Dockerfiles.
TaskFlow CI/CD automation verified using Jenkins Poll SCM and Docker.
