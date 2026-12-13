"""Polite HTTP client for the public MacNutrition menu report.

* One request at a time with a minimum delay between requests.
* Retries with exponential backoff on network errors and 5xx/429 responses.
* Keeps the ASP.NET session cookie, which the site uses to remember the
  selected menu date between the page load and the report requests.
"""

from __future__ import annotations

import logging
import random
import time
from typing import Callable, Optional

import httpx

from .provenance import evidence

BASE_URL = "https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport"
USER_AGENT = "MacFoodyMenuSync/0.1 (+https://github.com/MaDaAi/MacFoody)"

log = logging.getLogger(__name__)


class FetchError(Exception):
    pass


class MenuClient:
    def __init__(
        self,
        base_url: str = BASE_URL,
        min_interval: float = 0.75,
        max_retries: int = 4,
        timeout: float = 30.0,
        transport: Optional[httpx.BaseTransport] = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.min_interval = min_interval
        self.max_retries = max_retries
        self._sleep = sleep
        self._last = 0.0
        self.request_count = 0
        #: Evidence for every successful response, in order (see provenance.py).
        self.responses: list[dict] = []
        self._http = httpx.Client(
            timeout=timeout,
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT, "Accept-Language": "en-CA"},
            transport=transport,
        )

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> "MenuClient":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    def _throttle(self) -> None:
        wait = self.min_interval - (time.monotonic() - self._last)
        if wait > 0:
            self._sleep(wait)
        self._last = time.monotonic()

    def _request(self, method: str, path: str, data: Optional[dict] = None) -> str:
        url = f"{self.base_url}/{path.lstrip('/')}"
        attempt = 0
        while True:
            self._throttle()
            self.request_count += 1
            try:
                resp = self._http.request(method, url, data=data)
                if resp.status_code == 429 or resp.status_code >= 500:
                    raise FetchError(f"HTTP {resp.status_code} for {url}")
                if resp.status_code >= 400:
                    # Client errors are not retried: the request itself is wrong.
                    raise FetchError(f"HTTP {resp.status_code} for {url} (not retried)")
                self.responses.append(evidence(resp))
                return resp.text
            except (httpx.TransportError, FetchError) as exc:
                if isinstance(exc, FetchError) and "not retried" in str(exc):
                    raise
                attempt += 1
                if attempt > self.max_retries:
                    raise FetchError(f"giving up on {url}: {exc}") from exc
                backoff = min(60.0, (2 ** attempt)) + random.uniform(0, 0.5)
                log.warning("retry %s/%s for %s in %.1fs: %s", attempt, self.max_retries, url, backoff, exc)
                self._sleep(backoff)

    # -- endpoints ---------------------------------------------------------

    def menu_page(self, yyyymmdd: Optional[str] = None) -> str:
        if yyyymmdd is None:
            return self._request("GET", "Today")
        return self._request("GET", f"GetDate?dt={yyyymmdd}")

    def report(self, menu_id: str) -> str:
        return self._request("POST", f"GetReport/{menu_id}", {"allergens": "", "tags": ""})

    def label(self, menu_id: str, line_id: str) -> str:
        return self._request("POST", f"GetLabel/{menu_id}/{line_id}", {"allergens": "", "tags": ""})


def page_url(yyyymmdd: Optional[str] = None) -> str:
    return f"{BASE_URL}/Today" if yyyymmdd is None else f"{BASE_URL}/GetDate?dt={yyyymmdd}"
