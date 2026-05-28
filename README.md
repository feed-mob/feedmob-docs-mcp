# FeedMob Docs MCP

Streamable HTTP MCP server for the built documentation SQLite database.

## Build docs database

```bash
python3 scripts/build_db.py --scraped-dir scraped --output data/db/docs.sqlite
```

The raw `scraped/` directory is ignored and is not copied into the Docker image.

## Local development

```bash
npm install
npm test
HOST=0.0.0.0 PORT=3000 AUTH_MODE=none npm start
```

Health check:

```bash
curl http://127.0.0.1:3000/health
```

MCP endpoint:

```text
POST /mcp
```

## Coolify phase-one env

```text
AUTH_MODE=none
HOST=0.0.0.0
PORT=3000
```
