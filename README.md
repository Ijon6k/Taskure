<div align="center">
  <img src="assets/taskurelogo2.webp" alt="Taskure" width="96" />
</div>

<div align="center">
  <a href="https://go.dev"><img src="https://img.shields.io/badge/Go-1.25-00ADD8?logo=go&logoColor=white" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" /></a>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16-000000?logo=next.js" /></a>
  <a href="https://podman.io"><img src="https://img.shields.io/badge/Podman-ready-892CA0?logo=podman&logoColor=white" /></a>
  <a href="https://www.docker.com"><img src="https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white" /></a>
  <a href="https://github.com/Ijon6k/Taskure/pkgs/container/taskure%2Fbackend"><img src="https://img.shields.io/badge/GHCR-Images-blue?logo=github" /></a>
  <a href="LICENSE"><img src="LICENSE" alt="MIT" /></a>
</div>

<div align="center">
  <b>Taskure</b> — self-hosted multi-user personal workspace for Kanban, Markdown notebooks, asset storage, and AI-assisted workflows.
</div>

---

## Preview

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/preview-home.png" alt="Home Focus Dashboard" />
      <br /><sub><b>Home &amp; Focus Queue</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/preview-board.png" alt="Kanban Board" />
      <br /><sub><b>Kanban Board</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/preview-overview.png" alt="Project Overview" />
      <br /><sub><b>Project Overview</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/preview-notebook.jpg" alt="Markdown Notebook & RAG" />
      <br /><sub><b>Markdown Notebook</b></sub>
    </td>
  </tr>
</table>

---

## Deployment & Setup

### Option 1: Production Compose (`compose.yaml` — Prebuilt Images)

Best for self-hosting without cloning or building from source.

```bash
# 1. Create a folder for Taskure
mkdir -p ~/taskure && cd ~/taskure

# 2. Download compose.yaml and .env.example
curl -fsSL https://raw.githubusercontent.com/Ijon6k/Taskure/main/compose.yaml -o compose.yaml
curl -fsSL https://raw.githubusercontent.com/Ijon6k/Taskure/main/.env.example -o .env.example

# 3. Create .env and configure your secrets
cp .env.example .env
```

Before starting, edit `.env` (especially if exposed beyond localhost):
- `JWT_SECRET` — random string (min 32 characters)
- `ENCRYPTION_KEY` — 32-byte key for encrypting user BYOK AI keys
- `INTERNAL_SERVICE_TOKEN` — shared secret between Go API and Python AI
- `STRICT_SECRETS=true` & `COOKIE_SECURE=true` — recommended when deployed behind HTTPS
- `OPENAI_EMBEDDING_MODEL=text-embedding-3-small` — optional override for RAG embeddings

```bash
# 4. Pull and start all containers (Docker or Podman)
docker compose up -d
# or with Podman:
podman compose up -d

# 5. Useful lifecycle commands
docker compose logs -f api ai     # follow API & AI worker logs
docker compose pull && docker compose up -d   # upgrade to newer image tag
docker compose down               # stop containers (keeps database/storage volumes)
```

Open **`http://localhost:1106`**, create the initial admin account at `/setup`, and optionally invite additional users from **Settings → Team & Access**. Each user gets an isolated personal workspace and private BYOK AI provider keys.

#### Container Image Tags (`IMAGE_TAG` in `.env`)
* **`IMAGE_TAG=latest`** *(default)*: Latest stable release from `main`.
* **`IMAGE_TAG=dev`**: Development builds from `dev`.
* **`IMAGE_TAG=sha-<commit>`**: Pinned commit SHA for reproducible deployments.

---

### Option 2: Build from Source (`compose.dev.yaml`)

Best for modifying code or running local container builds instead of pulling GHCR images. Note that `compose.dev.yaml` uses **Compose profiles** (`--profile full` starts the entire stack).

```bash
# 1. Clone the repository
git clone https://github.com/Ijon6k/Taskure.git
cd Taskure

# 2. Prepare environment file
cp .env.example .env

# 3. Build and start the full stack
docker compose -f compose.dev.yaml --profile full up -d --build
# or with Podman:
podman compose -f compose.dev.yaml --profile full up -d --build
```

Useful `compose.dev.yaml` commands:

```bash
# Rebuild only specific services after code edits (e.g. Go API + Next.js Web)
podman compose -f compose.dev.yaml --profile full up -d --build api web

# Start only backing stores (Postgres + SeaweedFS)
podman compose -f compose.dev.yaml up -d postgres seaweedfs

# Available profiles: full, services, caddy, web, api, ai
podman compose -f compose.dev.yaml --profile full ps
podman compose -f compose.dev.yaml --profile full logs -f ai api
podman compose -f compose.dev.yaml --profile full down
```

---

### Option 3: Local Development (Bare Metal)

Run Postgres and SeaweedFS in containers while running Go, Python AI, and Next.js directly on your host:

```bash
# 1. Start backing stores
podman compose -f compose.dev.yaml up -d postgres seaweedfs

# 2. Terminal 1 — Go REST API (:4000)
cd backend && go run ./cmd/server

# 3. Terminal 2 — Python AI Server (:5000) & Outbox Worker
cd ai && uv run uvicorn services.ai.main:app --host 0.0.0.0 --port 5000 --reload
# (Optional Terminal 2b for background RAG/memory indexing)
cd ai && uv run python -m services.ai.workers

# 4. Terminal 3 — Next.js Frontend (:3000)
cd frontend && bun install && bun dev
```

---

## Screenshots

| | | |
|:---:|:---:|:---:|
| ![Kanban](assets/preview/kanban.webp) | ![Notebook](assets/preview/notebook.webp) | ![Task](assets/preview/task.webp) |
| *Kanban board* | *Notebook editor* | *Task drawer* |
| ![Overview](assets/preview/overview.webp) | ![Settings](assets/preview/settings.webp) | |
| *Project dashboard* | *Settings & themes* | |

---

## Features & Docs

| Feature | Description |
|:---|:---|
| **Kanban Board** | Drag & drop columns, tasks, multi-facet filtering, inline editing |
| **Today's Focus** | Priority-ranked focus feed across active projects |
| **Notebook Editor** | TipTap Markdown editor with tables, checklists, slash `/` menu, and RAG indexing |
| **AI Assistant & RAG** | Streaming chat (Fast, Thinking, Plan, Agent), tool calling, pgvector + FTS hybrid search |
| **Multi-Tenant & BYOK** | Per-user personal workspace isolation, private encrypted API keys, admin invites |
| **Asset Storage** | SeaweedFS S3 object storage with automatic WebP thumbnail variants and document RAG |
| **Templates & Backup** | Project templates, JSON board import/export, and full workspace backup |
| **Themes** | Graphite, Dark, and Light themes with customizable accent colors |

Detailed documentation:
- [AI Capabilities, Modes, Tools & RAG Guide](docs/AI.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Database Schema](docs/DATABASE.md)
- [Development & Testing](docs/DEVELOPMENT.md)

---

## Services & Architecture

In containerized deployments, **only port `1106` (Caddy gateway) is exposed to the host**.

| Service | Technology | Internal Port | Host Port | Role |
|:---|:---|:---:|:---:|:---|
| **Gateway** | Caddy 2 Alpine | `80` | `1106` | Reverse proxy & entry point |
| **Web** | Next.js 16 · React 19 · shadcn/ui | `3000` | — | Frontend application |
| **API** | Go 1.25 · Gin · GORM | `4000` | — | Auth, multi-tenant REST API, tool engine & media proxy |
| **AI** | Python 3.12 · FastAPI · pgvector | `5000` | — | Agent orchestrator, hybrid RAG & background workers |
| **PostgreSQL** | Postgres 16 + pgvector | `5432` | — | Relational & vector store |
| **SeaweedFS** | SeaweedFS S3 | `9000` | — | Object storage for attachments & documents |

---

## License

MIT · [Ijon6k](https://github.com/Ijon6k)
