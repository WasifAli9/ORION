"""Build ORION_Lightsail_Deploy_Guide.pdf into Requirements/ and docs/architecture/.

The editable Markdown twin is docs/architecture/ORION_Lightsail_Deploy_Guide.md.
Keep that file in sync when this script's wording changes.
"""

from pathlib import Path
from shutil import copy2

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, Preformatted, SimpleDocTemplate

root = Path(__file__).resolve().parents[1]
out = root / "Requirements" / "ORION_Lightsail_Deploy_Guide.pdf"
docs_out = root / "docs" / "architecture" / "ORION_Lightsail_Deploy_Guide.pdf"
out.parent.mkdir(parents=True, exist_ok=True)
docs_out.parent.mkdir(parents=True, exist_ok=True)

doc = SimpleDocTemplate(
    str(out),
    pagesize=A4,
    leftMargin=18 * mm,
    rightMargin=18 * mm,
    topMargin=16 * mm,
    bottomMargin=16 * mm,
    title="ORION Lightsail Deploy Guide",
    author="ORION FYP Team",
)

styles = getSampleStyleSheet()
navy = HexColor("#17263d")
brass = HexColor("#6E5428")
styles.add(ParagraphStyle(name="TitleOR", parent=styles["Title"], textColor=navy, fontSize=18, spaceAfter=8))
styles.add(
    ParagraphStyle(name="H1OR", parent=styles["Heading1"], textColor=navy, fontSize=14, spaceBefore=14, spaceAfter=6)
)
styles.add(
    ParagraphStyle(name="H2OR", parent=styles["Heading2"], textColor=navy, fontSize=12, spaceBefore=10, spaceAfter=4)
)
styles.add(ParagraphStyle(name="BodyOR", parent=styles["BodyText"], fontSize=10, leading=14, spaceAfter=6))
styles.add(
    ParagraphStyle(
        name="CodeOR",
        parent=styles["Code"],
        fontName="Courier",
        fontSize=8.5,
        leading=11,
        backColor=HexColor("#F2F7F8"),
        spaceBefore=4,
        spaceAfter=8,
        leftIndent=4,
        rightIndent=4,
    )
)
styles.add(ParagraphStyle(name="NoteOR", parent=styles["BodyText"], fontSize=9, textColor=brass, leading=12, spaceAfter=8))

story = []


def title(text: str) -> None:
    story.append(Paragraph(text, styles["TitleOR"]))


def h1(text: str) -> None:
    story.append(Paragraph(text, styles["H1OR"]))


def h2(text: str) -> None:
    story.append(Paragraph(text, styles["H2OR"]))


def p(text: str) -> None:
    story.append(Paragraph(text, styles["BodyOR"]))


def code(text: str) -> None:
    story.append(Preformatted(text.strip("\n"), styles["CodeOR"]))


def note(text: str) -> None:
    story.append(Paragraph(text, styles["NoteOR"]))


title("ORION — Lightsail Access and Deploy Guide")
p("COMSATS University Islamabad · BS Software Engineering FYP · Product: ORION")
p(
    "This note explains how to open the Amazon Lightsail machine from a terminal, "
    "how the live site is set up, and how automated deploy works. Do not put passwords or API keys in this file."
)
note(
    "Live machine (at the time of writing): name <b>orion</b>, region <b>ap-south-1</b> (Mumbai), "
    "public IP <b>3.110.215.59</b>, plan <b>small_3_1</b> (2 GB, about USD 12/month). "
    "The IP can change if the instance is stopped and started without a static IP."
)

h1("1. What runs on Lightsail")
p("One Ubuntu 24.04 machine hosts everything for the demo:")
for item in [
    "Nginx on port 80 — serves the React site and proxies /api, /health, and /ws to the API",
    "ORION API (FastAPI via uvicorn) on 127.0.0.1:8000",
    "PostgreSQL 16, Redis 7, and Qdrant in Docker (bound to localhost only)",
    "Bank knowledge files under /opt/orion/backend/data, indexed into Qdrant collections named bahl__*",
]:
    p("• " + item)
p("Only ports <b>22</b> (SSH) and <b>80</b> (HTTP) are open to the internet. Database ports stay on the machine.")

h1("2. Open Lightsail from the terminal (SSH)")
h2("2.1 Prerequisites on your Windows PC")
p("• AWS CLI installed and configured for the IAM user ORION_User (region ap-south-1).")
p("• Private key file at the project root: <b>orion-lightsail.pem</b> (git-ignored).")
p("• OpenSSH client (built into Windows 10/11).")

h2("2.2 Get the current public IP")
code(
    r"""# PowerShell
$env:Path = "$env:USERPROFILE\.local\bin;" + $env:Path
aws lightsail get-instance --region ap-south-1 --instance-name orion --query "instance.publicIpAddress" --output text"""
)

h2("2.3 Sign in with SSH")
code(
    r"""# From the project folder D:\Uni folder\FPY
ssh -i .\orion-lightsail.pem ubuntu@3.110.215.59

# If Windows says the key permissions are too open:
icacls .\orion-lightsail.pem /inheritance:r
icacls .\orion-lightsail.pem /grant:r "$($env:USERNAME):(R)" """
)
p("After you connect, useful checks:")
code(
    """curl -s http://127.0.0.1:8000/health
sudo systemctl status orion-api --no-pager
sudo docker ps
curl -s http://127.0.0.1:6340/collections
sudo journalctl -u orion-api -n 50 --no-pager"""
)

h2("2.4 Open a single remote command without a full login")
code(r"""ssh -i .\orion-lightsail.pem ubuntu@3.110.215.59 "curl -s http://127.0.0.1:8000/health" """)

h1("3. Useful AWS Lightsail CLI commands")
code(
    """# Who am I?
aws sts get-caller-identity

# List instances
aws lightsail get-instances --region ap-south-1 --query "instances[].{name:name,ip:publicIpAddress,state:state.name}" --output table

# Open only SSH and HTTP (firewall)
aws lightsail put-instance-public-ports --region ap-south-1 --instance-name orion --port-infos fromPort=22,toPort=22,protocol=tcp fromPort=80,toPort=80,protocol=tcp

# Stop / start (saves money when not demonstrating; IP may change)
aws lightsail stop-instance --region ap-south-1 --instance-name orion
aws lightsail start-instance --region ap-south-1 --instance-name orion"""
)
note(
    "ORION_User needs a policy that allows lightsail:* (for example the inline policy LightsailFullAccessPolicy). "
    "Without it, create-instance and get-bundles fail with AccessDenied."
)

h1("4. First-time create and deploy (scripts in this repo)")
h2("4.1 Create the machine")
code(
    r"""# After aws configure
.\scripts\provision-lightsail.ps1
# Writes orion-lightsail.pem and prints the public IP"""
)

h2("4.2 Deploy the app from this PC")
code(r""".\scripts\deploy-lightsail.ps1 -HostName 3.110.215.59""")
p(
    "This builds the frontend, copies the project to /opt/orion, uploads backend/.env "
    "(with ALLOWED_ORIGINS set to the public IP), starts Docker services, runs Alembic, "
    "and enables the orion-api systemd unit plus Nginx."
)

h2("4.3 Load the knowledge base into Qdrant (required once)")
p("Documents on disk are not enough. Qdrant must hold the embeddings. On the server:")
code(
    """cd /opt/orion/backend
export PATH="$HOME/.local/bin:$PATH"
uv run python scripts/data_ingestion.py
# Expect: Ingestion complete: 15 topics ..., 0 files failed
curl -s http://127.0.0.1:6340/collections
sudo systemctl restart orion-api"""
)
note(
    "If Qdrant collections are empty, chat connects but answers say it has no information. "
    "Redis holds short-lived session topics; Qdrant holds the searchable document chunks."
)

h1("5. GitHub Action (automated deploy)")
p("File: <b>.github/workflows/deploy.yml</b>. It runs on every push to <b>develop</b>, and can be started by hand.")
p("Repository secrets that must exist on GitHub:")
for item in [
    "LIGHTSAIL_HOST — public IP, e.g. 3.110.215.59",
    "LIGHTSAIL_SSH_KEY — full text of orion-lightsail.pem",
    "ORION_ENV — full text of backend/.env (includes Azure/Foundry keys; never commit this file)",
]:
    p("• " + item)
p(
    "The Action builds the site, rsyncs the tree to /opt/orion, writes .env, and runs scripts/lightsail-remote.sh. "
    "It does <b>not</b> re-run data_ingestion.py. Re-ingest only when documents change."
)
note(
    "At the time of writing, the workflow file may still be only on the local machine. "
    "Commit and push it to develop, then add the three secrets, before the Action can run."
)

h1("6. Problems we already hit and the fixes")
h2("Blank dark page")
p(
    "Cause: crypto.randomUUID is unavailable on plain HTTP. Chat created an id at startup and crashed React. "
    "Fix: frontend/src/id.js (newId) used from ChatWidget and chatSocket. Hard-refresh after deploy (Ctrl+F5)."
)
h2("Chat Offline / WebSocket 403")
p(
    "Cause: ALLOWED_ORIGINS in backend/.env only listed http://localhost:5173. "
    "The live origin was rejected in chat.py. Fix: include the public URL, then restart orion-api."
)
h2("Answers with no bank knowledge")
p("Cause: Qdrant collections list was empty. Fix: run scripts/data_ingestion.py on the server.")
h2("IAM AccessDenied for Lightsail")
p(
    "Cause: AmazonLightsailFullAccess did not appear in the policy search. "
    "Fix: create an inline JSON policy with Action lightsail:* and Resource *, attach it to ORION_User."
)

h1("7. Important paths on the server")
code(
    """/opt/orion/                 # application root
/opt/orion/frontend/dist/   # Nginx document root
/opt/orion/backend/.env     # secrets (chmod 600)
/opt/orion/backend/data/    # KB + query engine
/etc/nginx/sites-available/orion
/etc/systemd/system/orion-api.service
/tmp/orion-ingest.log       # last ingest log (if kept)"""
)

h1("8. Security rules")
p("• Never paste root or IAM passwords into chat or into this PDF.")
p("• Never commit backend/.env or *.pem.")
p("• Prefer IAM access keys for the CLI; rotate any key that was shared.")
p("• Keep PostgreSQL, Redis, and Qdrant on 127.0.0.1 only.")
p("• Stop the instance when you are not demonstrating, to save credits.")
p("• Azure / Foundry usage is billed separately from AWS.")

h1("9. Quick “is it alive?” checklist")
code(
    """# From your PC
curl http://3.110.215.59/health
# Expect: {"status":"ok","app":"ORION"}

# Open the site
start http://3.110.215.59

# On the server
sudo systemctl is-active orion-api
sudo docker ps
curl -s http://127.0.0.1:6340/collections"""
)

p("End of guide. Update the public IP in this document if Lightsail assigns a new address.")

doc.build(story)
copy2(out, docs_out)
print(f"wrote {out} ({out.stat().st_size} bytes)")
print(f"wrote {docs_out} ({docs_out.stat().st_size} bytes)")
