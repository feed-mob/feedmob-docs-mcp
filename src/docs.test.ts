import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { DocsStore } from "./docs.js";

function createFixtureDb(): string {
  const dir = mkdtempSync(join(tmpdir(), "docs-mcp-"));
  const dbPath = join(dir, "docs.sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec(`
    create table pages (
      id integer primary key,
      page_id text not null unique,
      title text not null,
      path text not null unique,
      url text,
      depth integer,
      version integer,
      created_at text,
      content text not null
    );
    create virtual table pages_fts using fts5(
      title,
      content,
      path unindexed,
      page_id unindexed,
      content='pages',
      content_rowid='id'
    );
  `);
  const insert = db.prepare(`
    insert into pages(page_id, title, path, url, depth, version, created_at, content)
    values (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = insert.run(
    "123",
    "Campaign Pacing",
    "campaign-pacing.md",
    "https://example.com/campaign-pacing",
    1,
    2,
    "2026-03-17T13:12:06.426Z",
    "Campaign pacing explains daily budgets and delivery."
  );
  db.prepare(`
    insert into pages_fts(rowid, title, content, path, page_id)
    values (?, ?, ?, ?, ?)
  `).run(
    Number(result.lastInsertRowid),
    "Campaign Pacing",
    "Campaign pacing explains daily budgets and delivery.",
    "campaign-pacing.md",
    "123"
  );
  db.close();
  return dbPath;
}

test("searchDocs returns ranked snippets from FTS5", () => {
  const dbPath = createFixtureDb();
  try {
    const store = new DocsStore(dbPath);
    const results = store.searchDocs("campaign", 5);
    assert.equal(results.length, 1);
    assert.equal(results[0].pageId, "123");
    assert.equal(results[0].title, "Campaign Pacing");
    assert.match(results[0].snippet, /Campaign/);
    store.close();
  } finally {
    rmSync(join(dbPath, ".."), { recursive: true, force: true });
  }
});

test("getPage returns a page by id or path", () => {
  const dbPath = createFixtureDb();
  try {
    const store = new DocsStore(dbPath);
    assert.equal(store.getPage("123")?.path, "campaign-pacing.md");
    assert.equal(store.getPage("campaign-pacing.md")?.pageId, "123");
    store.close();
  } finally {
    rmSync(join(dbPath, ".."), { recursive: true, force: true });
  }
});
