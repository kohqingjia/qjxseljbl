FROM node:22-slim AS web
WORKDIR /web
# Builds the frontend if web/ exists; otherwise produces an empty dist so the backend placeholder shows.
COPY . /src
RUN if [ -f /src/web/package.json ]; then cd /src/web && npm ci && npm run build && cp -r dist /web/dist; else mkdir -p /web/dist-empty; fi

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
COPY server/requirements.txt server/requirements.txt
RUN pip install -r server/requirements.txt
COPY server server
COPY voice voice
COPY --from=web /web /app/web
CMD ["sh", "-c", "uvicorn server.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
