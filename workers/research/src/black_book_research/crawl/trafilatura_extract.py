"""Trafilatura HTML extraction bridge (docs/decisions-carryover.md,
"Acquisition crawler runtime": decision item 5).

Reads a JSON payload `{"html": "...", "url": "..."?}` from stdin, writes
`{"text": "...", "title": "...", "date": "..."}` to stdout. One purpose: let
the TypeScript research pipeline (which owns SSRF-safe fetching via
`executeSafeFetch`, per docs/decisions-carryover.md, "Acquisition crawler
runtime" item 7) get main-text extraction quality from
Trafilatura instead of a regex tag-strip, without needing the full Scrapy
crawl-campaign machinery for a single already-fetched page.

Usage:
    uv run python3 -m black_book_research.crawl.trafilatura_extract <<< '{"html": "..."}'
"""

from __future__ import annotations

import json
import sys
from urllib.parse import urlparse

import trafilatura

MAX_INPUT_BYTES = 10 * 1024 * 1024


def extract_page(html: str, url: str | None = None) -> dict[str, str | None]:
    text = trafilatura.extract(
        html,
        url=url,
        output_format="txt",
        include_comments=False,
        include_tables=True,
        include_links=False,
        favor_precision=True,
    )
    metadata = trafilatura.extract_metadata(html, default_url=url)
    return {
        "text": text or "",
        "title": metadata.title if metadata else None,
        "date": metadata.date if metadata else None,
    }


def main() -> None:
    raw_bytes = sys.stdin.buffer.read(MAX_INPUT_BYTES + 1)
    if len(raw_bytes) > MAX_INPUT_BYTES:
        json.dump({"error": f"input exceeds maximum size ({MAX_INPUT_BYTES} bytes)"}, sys.stdout)
        sys.exit(1)
    try:
        raw = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as error:
        json.dump({"error": f"invalid UTF-8 input: {error}"}, sys.stdout)
        sys.exit(1)
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as error:
        json.dump({"error": f"invalid JSON input: {error}"}, sys.stdout)
        sys.exit(1)
    if not isinstance(payload, dict):
        json.dump({"error": "payload must be a JSON object"}, sys.stdout)
        sys.exit(1)

    html = payload.get("html")
    if not isinstance(html, str) or not html.strip():
        json.dump({"error": "payload.html must be a non-empty string"}, sys.stdout)
        sys.exit(1)

    url = payload.get("url")
    if url is not None:
        if not isinstance(url, str):
            json.dump({"error": "payload.url must be a string"}, sys.stdout)
            sys.exit(1)
        parsed = urlparse(url)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            json.dump({"error": "payload.url must be an http(s) URL"}, sys.stdout)
            sys.exit(1)

    result = extract_page(html, url)
    json.dump(result, sys.stdout)


if __name__ == "__main__":
    main()
