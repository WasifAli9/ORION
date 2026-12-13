# Architecture: Infrastructure and deployment

**Last verified:** 2026-12-13  
**Reflects release:** live Lightsail demo (`orion` in `ap-south-1`)

## Overview

ORION's demo runs on one Amazon Lightsail machine in Mumbai. That machine serves the website,
the API, PostgreSQL, Redis and Qdrant. The language model and embeddings stay on Azure
(Foundry / OpenAI), so the server does not need a GPU. Local development still uses
`npm run dev` on a laptop; the public site is a separate copy of the same code.

## In plain terms

When someone opens the public address, Caddy (a web server that gets and renews HTTPS certificates by itself) gives them the website. Chat and admin calls go
through the same address to the API. Redis remembers the open chat for about 30 minutes.
PostgreSQL keeps conversations and escalation cases. Qdrant holds the bank documents as
searchable pieces. Azure answers the AI calls.

```mermaid
flowchart TB
  Visitor[Visitor browser] -->|HTTPS 443 / HTTP 80| Caddy
  Caddy -->|static files| Dist[frontend/dist]
  Caddy -->|/api /health /ws| API[ORION API<br/>127.0.0.1:8000]
  API --> Redis[(Redis)]
  API --> PG[(PostgreSQL 16)]
  API --> Qdrant[(Qdrant<br/>bahl__* collections)]
  API --> Azure[Azure Foundry<br/>and embeddings]
```

## Where it runs today

| Item | Value |
|---|---|
| Provider | Amazon Lightsail |
| Instance name | `orion` |
| Region | `ap-south-1` (Mumbai) |
| Plan | `small_3_1` (2 GB RAM, about USD 12 / month) |
| OS | Ubuntu 24.04 |
| Public URL | `https://3-110-215-59.sslip.io` and `http://3.110.215.59` (IP can change if the instance is stopped without a static IP) |
| Open ports | 22 (SSH), 80 (HTTP), 443 (HTTPS) |
| App path on the server | `/opt/orion` |

Database ports stay on `127.0.0.1`. They are not open to the internet.

## How a deploy works

```mermaid
flowchart LR
  Push[Push to main] --> GHA[GitHub Action<br/>Deploy to Lightsail]
  GHA --> Build[Build frontend]
  GHA --> Sync[Copy files to /opt/orion]
  Sync --> Env[Write backend/.env]
  Env --> Remote[scripts/lightsail-remote.sh]
  Remote --> Docker[Docker: Postgres Redis Qdrant]
  Remote --> Migrate[Alembic upgrade]
  Remote --> Unit[systemd orion-api]
  Remote --> Caddy2[Caddy in Docker]
```

1. A push to **`main`** (or a manual “Run workflow”) starts `.github/workflows/deploy.yml`.
2. GitHub builds the website.
3. It copies the project to the Lightsail machine over SSH and writes `backend/.env` from the
   `ORION_ENV` secret.
4. `scripts/lightsail-remote.sh` starts Docker, runs migrations, restarts the API service, and
   starts Caddy (`backend/Caddyfile`, service `caddy` in `backend/docker-compose.prod.yml`).

### What the Action does not do

- It does **not** re-index documents into Qdrant. Files uploaded on the admin Knowledge page stay on disk
  until staff press Inject (F011, F014). After files are copied into `backend/data/bahl_kb` by hand, run
  `uv run python scripts/data_ingestion.py` on the server once.
- It keeps `backend/data/` on the server (rsync `protect` rule), so uploaded documents and their kept versions
  (`backend/data/document_versions/`) survive a deploy.
- It does **not** create the Lightsail machine. That is `scripts/provision-lightsail.ps1` on a
  developer PC after `aws configure`.

### Repository secrets (GitHub)

| Secret | Purpose |
|---|---|
| `LIGHTSAIL_HOST` | Public IP of the machine |
| `LIGHTSAIL_SSH_KEY` | Private key (`orion-lightsail.pem`) |
| `ORION_ENV` | Full contents of `backend/.env` |
| `ORION_DOMAIN` (optional) | Domain for HTTPS. Empty means `<ip-with-dashes>.sslip.io`, a free name that points at the IP |

Never commit `.env` or `*.pem`. Both are git-ignored.

## Local scripts

| Script | What it does |
|---|---|
| `scripts/provision-lightsail.ps1` | Creates the 2 GB Ubuntu instance and the SSH key |
| `scripts/deploy-lightsail.ps1 -HostName <ip>` | Builds and deploys from a Windows PC |
| `scripts/lightsail-remote.sh` | Runs on the server: Docker, Alembic, systemd, Caddy |
| `scripts/make_lightsail_guide_pdf.py` | Rebuilds `Requirements/ORION_Lightsail_Deploy_Guide.pdf` and `docs/architecture/ORION_Lightsail_Deploy_Guide.pdf` |

## Open the server from a terminal

```powershell
cd "D:\Uni folder\FPY"
aws lightsail get-instance --region ap-south-1 --instance-name orion --query "instance.publicIpAddress" --output text
ssh -i .\orion-lightsail.pem ubuntu@<ip>
```

On the server:

```bash
curl -s http://127.0.0.1:8000/health
sudo systemctl status orion-api --no-pager
sudo docker ps
curl -s http://127.0.0.1:6340/collections
```

## Settings that must match the public site

| Setting | Why |
|---|---|
| `STAFF_TOKEN_SECRET` must be a long random value | Its default would let anyone forge an admin login |
| `MAX_UPLOAD_MB` (default 20) and `SEARCH_MODE` (default `dense`) | Upload size limit; `hybrid` adds search by exact words |
| `ALLOWED_ORIGINS` must include `http://<public-ip>` and `https://<ORION_DOMAIN>` | Otherwise the chat WebSocket returns 403 and the widget stays Offline |
| Qdrant must contain the `bahl__*` collections | Otherwise chat is online but answers have no document support |
| Website uses same-origin API and WebSocket in production | `frontend/src/config.js` uses the page's own host when built for production |

Chat ids use `frontend/src/id.js` so the site works on plain HTTP (browsers hide
`crypto.randomUUID` off HTTPS).

## Dependencies

| Dependency | Role |
|---|---|
| Lightsail Ubuntu host | Runs Caddy, API, Docker |
| PostgreSQL 16 | Conversations, cases, staff users |
| Redis 7 | Live session memory and topic list |
| Qdrant | Document search |
| Azure Foundry / embeddings | Classification, generation, dense vectors |
| GitHub Actions | Automated deploy from `main` |

## Current limitations

- Plain HTTP on the IP stays open for the mobile app. Browsers mark that address “Not secure”; the HTTPS address is fine.
- The public IP is not a fixed Lightsail static IP; stopping the instance can change it. Update
  `LIGHTSAIL_HOST`, `ALLOWED_ORIGINS`, and the Action secrets if that happens.
- Files copied to the server by hand still need `data_ingestion.py`; uploads through the admin page do not.
- Azure usage is billed outside AWS.
- Longer deploy guide:
  [Markdown](ORION_Lightsail_Deploy_Guide.md) ·
  [PDF in docs](ORION_Lightsail_Deploy_Guide.pdf) ·
  [PDF in Requirements](../../Requirements/ORION_Lightsail_Deploy_Guide.pdf)

## Related docs

- [Lightsail deploy guide (Markdown)](ORION_Lightsail_Deploy_Guide.md)
- [Current state](current-state.md)
- [API contract](../api-contract.md)
- [Known issues](../known-issues.md)
- [F005 live chat](../implementation/features/F005-live-chat-websocket.md)
