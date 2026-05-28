import json
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class BuildDbTest(unittest.TestCase):
    def test_build_db_creates_pages_and_searchable_fts(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            tmp_path = Path(temp_dir)
            scraped = tmp_path / "scraped"
            scraped.mkdir()
            (scraped / "001-Test-Page.md").write_text(
                "# Test Page\n\n"
                "- **Page ID:** 123\n"
                "- **URL:** https://example.com/test\n\n"
                "---\n\n"
                "Alpha beta campaign pacing details.\n",
                encoding="utf-8",
            )
            (scraped / "index.json").write_text(
                json.dumps(
                    {
                        "count": 1,
                        "pages": [
                            {
                                "pageId": "123",
                                "title": "Test Page",
                                "depth": 0,
                                "url": "https://example.com/test",
                                "file": "001-Test-Page.md",
                                "version": 4,
                                "createdAt": "2026-03-17T13:12:06.426Z",
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )

            output = tmp_path / "data" / "db" / "docs.sqlite"
            subprocess.run(
                [
                    sys.executable,
                    "scripts/build_db.py",
                    "--scraped-dir",
                    str(scraped),
                    "--output",
                    str(output),
                ],
                check=True,
            )

            with sqlite3.connect(output) as conn:
                page = conn.execute(
                    "select page_id, title, path, url, content from pages"
                ).fetchone()
                self.assertEqual(
                    page[:4],
                    (
                        "123",
                        "Test Page",
                        "001-Test-Page.md",
                        "https://example.com/test",
                    ),
                )
                self.assertIn("campaign pacing", page[4])

                fts_count = conn.execute(
                    "select count(*) from pages_fts where pages_fts match 'campaign'"
                ).fetchone()[0]
                self.assertEqual(fts_count, 1)


if __name__ == "__main__":
    unittest.main()
