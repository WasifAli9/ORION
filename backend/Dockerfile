FROM python:3.11-slim

COPY --from=ghcr.io/astral-sh/uv:0.5 /uv /bin/uv
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 PYTHONUNBUFFERED=1

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY src ./src
RUN uv sync --frozen --no-dev

RUN useradd --create-home orion && chown -R orion /app
USER orion
ENV PATH=/app/.venv/bin:$PATH

EXPOSE 8000
CMD ["uvicorn", "orion.api:app", "--host", "0.0.0.0", "--port", "8000"]
