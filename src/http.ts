import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Request, Response } from "express";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createDocsMcpServer } from "./mcp.js";

const DEFAULT_DB_PATH = "data/db/docs.sqlite";

export function createHealthResponse(): { ok: true } {
  return { ok: true };
}

export function createApp(dbPath = process.env.DOCS_DB_PATH ?? DEFAULT_DB_PATH) {
  const host = process.env.HOST ?? "127.0.0.1";
  const app = createMcpExpressApp({ host });

  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json(createHealthResponse());
  });

  app.post("/mcp", async (req: Request, res: Response) => {
    const server = createDocsMcpServer(dbPath);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      res.on("close", () => {
        transport.close();
        void server.close();
      });
    } catch (error) {
      console.error("Error handling MCP request:", error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: "Internal server error",
          },
          id: null,
        });
      }
    }
  });

  app.get("/mcp", (_req: Request, res: Response) => {
    res.status(405).set("Allow", "POST").send("Method Not Allowed");
  });

  app.delete("/mcp", (_req: Request, res: Response) => {
    res.status(405).set("Allow", "POST").send("Method Not Allowed");
  });

  return app;
}

export function startServer(): void {
  const host = process.env.HOST ?? "127.0.0.1";
  const port = Number.parseInt(process.env.PORT ?? "3000", 10);
  const app = createApp();

  const server = app.listen(port, host, () => {
    console.log(`feedmob-docs-mcp listening on ${host}:${port}`);
  });
  server.on("error", (error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  startServer();
}
