#!/usr/bin/env python3

import argparse
import json
import sqlite3
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build docs SQLite database")
    parser.add_argument("--scraped-dir", default="scraped")
    parser.add_argument("--output", default="data/db/docs.sqlite")
    return parser.parse_args()


def load_index(scraped_dir: Path) -> list[dict]:
    index_path = scraped_dir / "index.json"
    with index_path.open("r", encoding="utf-8") as f:
        index = json.load(f)
    return index["pages"]


def create_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        drop table if exists pages_fts;
        drop table if exists pages;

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
        """
    )


def build_database(scraped_dir: Path, output: Path) -> int:
    pages = load_index(scraped_dir)
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        output.unlink()

    with sqlite3.connect(output) as conn:
        create_schema(conn)
        for page in pages:
            path = page["file"]
            markdown_path = scraped_dir / path
            content = markdown_path.read_text(encoding="utf-8")
            cursor = conn.execute(
                """
                insert into pages (
                  page_id, title, path, url, depth, version, created_at, content
                ) values (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(page["pageId"]),
                    page["title"],
                    path,
                    page.get("url"),
                    page.get("depth"),
                    page.get("version"),
                    page.get("createdAt"),
                    content,
                ),
            )
            conn.execute(
                """
                insert into pages_fts(rowid, title, content, path, page_id)
                values (?, ?, ?, ?, ?)
                """,
                (cursor.lastrowid, page["title"], content, path, str(page["pageId"])),
            )
        conn.execute("pragma optimize")
    return len(pages)


def main() -> None:
    args = parse_args()
    count = build_database(Path(args.scraped_dir), Path(args.output))
    print(f"Built {args.output} with {count} pages")


if __name__ == "__main__":
    main()
