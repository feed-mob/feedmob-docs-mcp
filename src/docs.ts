import { DatabaseSync } from "node:sqlite";

export type SearchResult = {
  pageId: string;
  title: string;
  path: string;
  url: string | null;
  snippet: string;
};

export type Page = {
  pageId: string;
  title: string;
  path: string;
  url: string | null;
  depth: number | null;
  version: number | null;
  createdAt: string | null;
  content: string;
};

type SearchRow = {
  page_id: string;
  title: string;
  path: string;
  url: string | null;
  snippet: string;
};

type PageRow = {
  page_id: string;
  title: string;
  path: string;
  url: string | null;
  depth: number | null;
  version: number | null;
  created_at: string | null;
  content: string;
};

export class DocsStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    this.db = new DatabaseSync(dbPath, { readOnly: true });
  }

  searchDocs(query: string, limit = 10): SearchResult[] {
    const ftsQuery = toFtsQuery(query);
    if (!ftsQuery) {
      return [];
    }

    const rows = this.db
      .prepare(
        `
        select
          pages.page_id,
          pages.title,
          pages.path,
          pages.url,
          snippet(pages_fts, 1, '[', ']', '...', 24) as snippet
        from pages_fts
        join pages on pages.id = pages_fts.rowid
        where pages_fts match ?
        order by bm25(pages_fts)
        limit ?
        `
      )
      .all(ftsQuery, clampLimit(limit)) as SearchRow[];

    return rows.map((row) => ({
      pageId: row.page_id,
      title: row.title,
      path: row.path,
      url: row.url,
      snippet: row.snippet,
    }));
  }

  getPage(idOrPath: string): Page | null {
    const row = this.db
      .prepare(
        `
        select page_id, title, path, url, depth, version, created_at, content
        from pages
        where page_id = ? or path = ?
        limit 1
        `
      )
      .get(idOrPath, idOrPath) as PageRow | undefined;

    if (!row) {
      return null;
    }

    return {
      pageId: row.page_id,
      title: row.title,
      path: row.path,
      url: row.url,
      depth: row.depth,
      version: row.version,
      createdAt: row.created_at,
      content: row.content,
    };
  }

  close(): void {
    this.db.close();
  }
}

function clampLimit(limit: number): number {
  if (!Number.isFinite(limit)) {
    return 10;
  }
  return Math.max(1, Math.min(50, Math.floor(limit)));
}

function toFtsQuery(query: string): string {
  return query
    .split(/\s+/)
    .map((part) => part.trim().replaceAll('"', ""))
    .filter(Boolean)
    .map((part) => `"${part}"`)
    .join(" ");
}
