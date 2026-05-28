import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { DocsStore } from "./docs.js";

export function createDocsMcpServer(dbPath: string): McpServer {
  const store = new DocsStore(dbPath);
  const server = new McpServer({
    name: "feedmob-docs-mcp",
    version: "0.1.0",
  });

  server.registerTool(
    "search_docs",
    {
      title: "Search docs",
      description: "Search the scraped documentation SQLite FTS5 index.",
      inputSchema: {
        query: z.string().min(1).describe("Search query"),
        limit: z.number().int().min(1).max(50).default(10).describe("Max results"),
      },
    },
    async ({ query, limit }) => {
      const results = store.searchDocs(query, limit);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ results }, null, 2),
          },
        ],
      };
    }
  );

  server.registerTool(
    "get_page",
    {
      title: "Get page",
      description: "Fetch a documentation page by page ID or path.",
      inputSchema: {
        id: z.string().min(1).describe("Page ID or markdown path"),
      },
    },
    async ({ id }) => {
      const page = store.getPage(id);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ page }, null, 2),
          },
        ],
      };
    }
  );

  const originalClose = server.close.bind(server);
  server.close = async () => {
    store.close();
    await originalClose();
  };

  return server;
}
