# MedInsight AI — Production Deployment Guide

This guide is written for engineers who have **only Docker installed** (no local Python, Node.js, or local MongoDB needed). Following these steps from a fresh clone with a filled-in `.env` file will produce a production-ready, deployed instance running against MongoDB Atlas and accessible via a public URL.

---

## 1. Step 1: Provision a Free-Tier MongoDB Atlas Cluster

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) (free M0 Sandbox cluster).
2. Create a new Shared (M0) Cluster:
   - Provider: **AWS** or **GCP**
   - Region: Choose the region closest to your deployment server
3. Set up Database Access:
   - Go to **Security** → **Database Access** → **Add New Database User**.
   - Authentication Method: **Password**.
   - Set a secure username (e.g. `medinsight_admin`) and generate a password (avoid special characters that require URL encoding, or URL-encode them).
   - Database User Privileges: **Read and write to any database** (or `Atlas admin`).
4. Set up Network Access:
   - Go to **Security** → **Network Access** → **Add IP Address**.
   - Select **Allow Access from Anywhere** (`0.0.0.0/0`) so your cloud containers can connect.
5. Retrieve your Connection String:
   - Go to **Database** → **Connect** → **Drivers** (Python 3.6+).
   - Copy the SRV connection URI, which looks like:
     ```text
     mongodb+srv://medinsight_admin:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
     ```

---

## 2. Step 2: Environment Variables Configuration

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Generate a cryptographically secure 32-byte JWT secret:
```bash
openssl rand -hex 32
```

Configure the following variables in your `.env` file:

| Variable | Required | Description | Example / Production Value |
| :--- | :--- | :--- | :--- |
| `JWT_SECRET_KEY` | **Yes** | 32-byte cryptographic secret for JWT token signing | Output of `openssl rand -hex 32` |
| `JWT_ALGORITHM` | No | JWT signing algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Session duration in minutes | `480` (8 hours) |
| `MONGODB_URI` | **Yes** | MongoDB Atlas SRV connection string | `mongodb+srv://user:pass@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority` |
| `MONGODB_DATABASE` | No | Database name in Atlas | `medinsight` |
| `CORS_ORIGINS` | **Yes** | Comma-separated list of allowed frontend origins | `https://your-app.up.railway.app,http://localhost:5173` |
| `VITE_API_BASE_URL` | **Yes** | Backend API base URL reachable by clients | `/api` (or `https://your-backend.up.railway.app/api`) |
| `VITE_DEMO_MODE` | No | Enables 1-click demo logins on the login page | `true` for demo/evaluation, `false` for production |
| `GEMINI_API_KEY` | Optional | Google Gemini API key for clinical AI copilot | `AIzaSy...` |
| `ML_MODEL_PATH` | No | In-container ML model artifact path | `app/ml/artifacts/model.joblib` |
| `ML_MODEL_TYPE` | No | Inference engine mode | `ensemble` |

---

## 3. Step 3: Recommended Hosting Platform — Railway Deployment

For a hackathon timeline with the least friction, **Railway** (`railway.app`) is recommended because it provides native Docker Compose and multi-service deployment with automatic TLS certificates, public domain routing, and zero buildpack friction.

### Option A: Railway Cloud Deployment (5-Minute Workflow)

1. **Push to GitHub**: Ensure your repository is pushed to GitHub.
2. **Create Project on Railway**:
   - Navigate to [railway.app](https://railway.app) and click **New Project** → **Deploy from GitHub repo**.
   - Select your `medinsight-ai` repository.
3. **Configure Environment Variables**:
   - In Railway dashboard, go to the service **Variables** tab.
   - Add the variables from your `.env` (Atlas `MONGODB_URI`, `JWT_SECRET_KEY`, `CORS_ORIGINS`, `VITE_DEMO_MODE=true`).
4. **Networking / Public Domain**:
   - Go to **Settings** → **Networking** → **Generate Domain**.
   - Copy your public domain (e.g., `https://medinsight-production.up.railway.app`).
   - Add this domain to `CORS_ORIGINS`.
5. **Automatic Healthchecks**:
   - Railway will automatically detect the healthchecks configured in `docker-compose.yml` (`/api/system/health` on port 8000 and HTTP 200 on port 5173).

---

## 4. Step 4: Building and Running via Docker Compose Locally or on Any VM

If deploying on a cloud VM (AWS EC2, DigitalOcean Droplet, GCP Compute Engine, or local Docker host):

### Build and start the production containers:
```bash
# Build with environment variables from .env
docker compose up --build -d
```

### Verify container health:
```bash
docker compose ps
```
Both `medinsight_backend` and `medinsight_frontend` will transition to `(healthy)`.

### Inspect live application logs:
```bash
# Backend REST API logs
docker compose logs -f backend

# Frontend Nginx logs
docker compose logs -f frontend
```

### Stop the services:
```bash
docker compose down
```

---

## 5. Step 5: Database Seeding & Demo User Accounts

When the backend container starts against a fresh MongoDB Atlas database, `lifespan` in `app/main.py` **automatically runs `seed_mongodb()`**, initializing the collections, creating indexes, and seeding the 6 standard institutional staff demo accounts.

To manually re-run or verify the seed operation using only Docker:

```bash
docker compose exec backend python -c "from app.database.mongo_seed import seed_mongodb; seed_mongodb()"
```

### Seeded Institutional Demo Accounts:

| Role | Username | Password | Default Landing Page | Authorized Scope |
| :--- | :--- | :--- | :--- | :--- |
| **Physician** | `dr.sarah` | `doctor123` | `/` | Overview, Patient Census, Admissions, Readmission Risk, Post-Discharge Care, Discharge Planning, Risk Reports |
| **Inpatient Nurse** | `nurse.emily` | `nurse123` | `/patients` | Inpatient Census, Ward Bed Management, Bedside Vitals, Post-Discharge Care, Readmission Risk |
| **Care Coordinator** | `coordinator.alex` | `coordinator123` | `/high-risk` | High-Risk Command Center, Care Coordination, Readmission Risk, Discharge Planning, Risk Reports |
| **Dietician** | `dietician.elena` | `dietician123` | `/post-discharge` | Patient Census, Clinical Nutrition & Dietary Continuity, EHR Review |
| **Rehab Specialist** | `rehab.david` | `rehab123` | `/post-discharge` | Patient Census, Physical Therapy & Functional Mobility, High-Risk Center |
| **Administrator** | `admin` | `admin123` | `/system-health` | Full system access, Administration Console, Analytics, Integrations, Risk Reports |

---

## 6. Step 6: Post-Deployment Verification Checklist

1. **Verify Backend Health & MongoDB Connection**:
   ```bash
   curl -s http://localhost:8000/api/system/health
   ```
   *Expected response:*
   ```json
   {
     "backend": "Healthy",
     "database": "Healthy",
     "ml_service": "Healthy",
     "status": "operational"
   }
   ```

2. **Verify Frontend Access & Role-Based Navigation**:
   - Open your browser to the deployed URL.
   - Log in as `dr.sarah`: confirms landing on `/` with 7 sidebar items.
   - Log in as `nurse.emily`: confirms landing on `/patients` with 4 sidebar items.
   - Log in as `coordinator.alex`: confirms landing on `/high-risk` with 6 sidebar items.
   - Log in as `dietician.elena`: confirms landing on `/post-discharge` with 2 sidebar items.
   - Log in as `rehab.david`: confirms landing on `/post-discharge` with 3 sidebar items.
   - Log in as `admin`: confirms landing on `/system-health` with all 11 sidebar items.
