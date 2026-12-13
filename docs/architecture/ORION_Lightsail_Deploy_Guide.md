# ORION — Lightsail Access and Deploy Guide

COMSATS University Islamabad · BS Software Engineering FYP · Product: ORION

This note explains how to open the Amazon Lightsail machine from a terminal, how the live site is set up, and how automated deploy works. Do not put passwords or API keys in this file.

> Live machine (at the time of writing): name **orion**, region **ap-south-1** (Mumbai), public IP **3.110.215.59**, plan **small_3_1** (2 GB, about USD 12/month). The IP can change if the instance is stopped and started without a static IP.

PDF copies of this guide:

- [`docs/architecture/ORION_Lightsail_Deploy_Guide.pdf`](ORION_Lightsail_Deploy_Guide.pdf)
- [`Requirements/ORION_Lightsail_Deploy_Guide.pdf`](../../Requirements/ORION_Lightsail_Deploy_Guide.pdf)

Shorter living summary: [infrastructure.md](infrastructure.md). Rebuild the PDF with `uv run python scripts/make_lightsail_guide_pdf.py` from the repo root (writes both PDF paths).

## 1. What runs on Lightsail

One Ubuntu 24.04 machine hosts everything for the demo:

- Caddy (Docker) on ports 80 and 443 — serves the React site, proxies `/api`, `/health`, and `/ws` to the API, and gets the HTTPS certificate
- ORION API (FastAPI via uvicorn) on `127.0.0.1:8000`
- PostgreSQL 16, Redis 7, and Qdrant in Docker (bound to localhost only)
- Bank knowledge files under `/opt/orion/backend/data`, indexed into Qdrant collections named `bahl__*`

Only ports **22** (SSH), **80** (HTTP) and **443** (HTTPS) are open to the internet. Database ports stay on the machine.

## 2. Open Lightsail from the terminal (SSH)

### 2.1 Prerequisites on your Windows PC

- AWS CLI installed and configured for the IAM user ORION_User (region `ap-south-1`).
- Private key file at the project root: **orion-lightsail.pem** (git-ignored).
- OpenSSH client (built into Windows 10/11).

### 2.2 Get the current public IP

```powershell
# PowerShell
$env:Path = "$env:USERPROFILE\.local\bin;" + $env:Path
aws lightsail get-instance --region ap-south-1 --instance-name orion --query "instance.publicIpAddress" --output text
```

### 2.3 Sign in with SSH

```powershell
# From the project folder D:\Uni folder\FPY
ssh -i .\orion-lightsail.pem ubuntu@3.110.215.59

# If Windows says the key permissions are too open:
icacls .\orion-lightsail.pem /inheritance:r
icacls .\orion-lightsail.pem /grant:r "$($env:USERNAME):(R)"
```

After you connect, useful checks:

```bash
curl -s http://127.0.0.1:8000/health
sudo systemctl status orion-api --no-pager
sudo docker ps
curl -s http://127.0.0.1:6340/collections
sudo journalctl -u orion-api -n 50 --no-pager
```

### 2.4 Open a single remote command without a full login

```powershell
ssh -i .\orion-lightsail.pem ubuntu@3.110.215.59 "curl -s http://127.0.0.1:8000/health"
```

## 3. Useful AWS Lightsail CLI commands

```powershell
# Who am I?
aws sts get-caller-identity

# List instances
aws lightsail get-instances --region ap-south-1 --query "instances[].{name:name,ip:publicIpAddress,state:state.name}" --output table

# Open only SSH and HTTP (firewall)
aws lightsail put-instance-public-ports --region ap-south-1 --instance-name orion --port-infos fromPort=22,toPort=22,protocol=tcp fromPort=80,toPort=80,protocol=tcp

# Stop / start (saves money when not demonstrating; IP may change)
aws lightsail stop-instance --region ap-south-1 --instance-name orion
aws lightsail start-instance --region ap-south-1 --instance-name orion
```

> ORION_User needs a policy that allows `lightsail:*` (for example the inline policy LightsailFullAccessPolicy). Without it, create-instance and get-bundles fail with AccessDenied.

## 4. First-time create and deploy (scripts in this repo)

### 4.1 Create the machine

```powershell
# After aws configure
.\scripts\provision-lightsail.ps1
# Writes orion-lightsail.pem and prints the public IP
```

### 4.2 Deploy the app from this PC

```powershell
.\scripts\deploy-lightsail.ps1 -HostName 3.110.215.59
```

This builds the frontend, copies the project to `/opt/orion`, uploads `backend/.env` (with `ALLOWED_ORIGINS` set to the public IP), starts Docker services, runs Alembic, and enables the `orion-api` systemd unit plus Caddy.

### 4.3 Load the knowledge base into Qdrant (required once)

Documents on disk are not enough. Qdrant must hold the embeddings. On the server:

```bash
cd /opt/orion/backend
export PATH="$HOME/.local/bin:$PATH"
uv run python scripts/data_ingestion.py
# Expect: Ingestion complete: 15 topics ..., 0 files failed
curl -s http://127.0.0.1:6340/collections
sudo systemctl restart orion-api
```

> If Qdrant collections are empty, chat connects but answers say it has no information. Redis holds short-lived session topics; Qdrant holds the searchable document chunks.

## 5. GitHub Action (automated deploy)

File: **`.github/workflows/deploy.yml`**. It runs on every push to **`main`** (or a manual “Run workflow”), and can be started by hand.

Repository secrets that must exist on GitHub:

- `LIGHTSAIL_HOST` — public IP, e.g. `3.110.215.59`
- `LIGHTSAIL_SSH_KEY` — full text of `orion-lightsail.pem`
- `ORION_ENV` — full text of `backend/.env` (includes Azure/Foundry keys; never commit this file)

The Action builds the site, rsyncs the tree to `/opt/orion`, writes `.env`, and runs `scripts/lightsail-remote.sh`. It does **not** re-run `data_ingestion.py`. Re-ingest only when documents change. Admin Knowledge uploads stay on disk until staff press Inject.

## 6. Problems we already hit and the fixes

### HTTPS works on the server but not from outside

Cause: the Lightsail firewall had no rule for port 443. Fix: Lightsail console, instance `orion`, Networking, add HTTPS (TCP 443), or `aws lightsail open-instance-public-ports --region ap-south-1 --instance-name orion --port-info fromPort=443,toPort=443,protocol=tcp`.

### Caddy does not start: "required variable ORION_DOMAIN is missing"

Cause: `sudo` drops environment variables. Fix: `lightsail-remote.sh` passes `ORION_DOMAIN` to `sudo docker compose` itself.

### Blank dark page

Cause: `crypto.randomUUID` is unavailable on plain HTTP. Chat created an id at startup and crashed React. Fix: `frontend/src/id.js` (`newId`) used from ChatWidget and chatSocket. Hard-refresh after deploy (Ctrl+F5).

### Chat Offline / WebSocket 403

Cause: `ALLOWED_ORIGINS` in `backend/.env` only listed `http://localhost:5173`. The live origin was rejected in `chat.py`. Fix: include the public URL, then restart `orion-api`.

### Answers with no bank knowledge

Cause: Qdrant collections list was empty. Fix: run `scripts/data_ingestion.py` on the server.

### IAM AccessDenied for Lightsail

Cause: AmazonLightsailFullAccess did not appear in the policy search. Fix: create an inline JSON policy with Action `lightsail:*` and Resource `*`, attach it to ORION_User.

## 7. Important paths on the server

```text
/opt/orion/                 # application root
/opt/orion/frontend/dist/   # website files Caddy serves
/opt/orion/backend/.env     # secrets (chmod 600)
/opt/orion/backend/data/    # KB + query engine
/opt/orion/backend/Caddyfile  # Caddy routes; certificates live in the caddy_data Docker volume
/etc/systemd/system/orion-api.service
/tmp/orion-ingest.log       # last ingest log (if kept)
```

## 8. Security rules

- Never paste root or IAM passwords into chat or into this guide.
- Never commit `backend/.env` or `*.pem`.
- Prefer IAM access keys for the CLI; rotate any key that was shared.
- Keep PostgreSQL, Redis, and Qdrant on `127.0.0.1` only.
- Stop the instance when you are not demonstrating, to save credits.
- Azure / Foundry usage is billed separately from AWS.

## 9. Quick “is it alive?” checklist

```powershell
# From your PC
curl https://3-110-215-59.sslip.io/health
# Expect: {"status":"ok","app":"ORION"}

# Open the site
start https://3-110-215-59.sslip.io
```

```bash
# On the server
sudo systemctl is-active orion-api
sudo docker ps
curl -s http://127.0.0.1:6340/collections
```

End of guide. Update the public IP in this document if Lightsail assigns a new address.
