"""Evidence that data really came from the official site.

For every response we keep what the *source server* said (HTTP status and its own
``Date`` header), the exact URL after redirects, the size, and a SHA-256 fingerprint
of the bytes received. Together with the GitHub Actions run that did the pull, this
lets anyone check when and from where each dataset was retrieved.
"""

from __future__ import annotations

import hashlib
import os
from datetime import timezone
from email.utils import parsedate_to_datetime
from typing import Optional

import httpx


def server_date(resp: httpx.Response) -> Optional[str]:
    """The source server's own timestamp for the response (HTTP ``Date`` header), as UTC ISO 8601."""
    raw = resp.headers.get("date")
    if not raw:
        return None
    try:
        dt = parsedate_to_datetime(raw)
    except (TypeError, ValueError):
        return None
    if dt.tzinfo is None:
        return None
    return dt.astimezone(timezone.utc).replace(microsecond=0).isoformat()


def evidence(resp: httpx.Response) -> dict:
    body = resp.content
    return {
        "url": str(resp.url),
        "method": resp.request.method if resp.request is not None else "GET",
        "status": resp.status_code,
        "serverDate": server_date(resp),
        "bytes": len(body),
        "sha256": hashlib.sha256(body).hexdigest(),
    }


def combined_sha256(items: list[dict]) -> Optional[str]:
    """One fingerprint for a batch of responses (order-sensitive)."""
    if not items:
        return None
    h = hashlib.sha256()
    for it in items:
        h.update(it["sha256"].encode())
    return h.hexdigest()


def run_url() -> Optional[str]:
    """Link to the GitHub Actions run doing this pull, when running in Actions."""
    server, repo, run_id = (os.environ.get(k) for k in ("GITHUB_SERVER_URL", "GITHUB_REPOSITORY", "GITHUB_RUN_ID"))
    if server and repo and run_id:
        return f"{server}/{repo}/actions/runs/{run_id}"
    return None
