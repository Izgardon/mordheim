"""Error reporting to PostHog (William, 16 Dec 2026: "look into free error reporting (posthog maybe)").

Off unless POSTHOG_API_KEY is set (the project key, the same one the frontend's VITE_POSTHOG_KEY holds). Then
PostHog's Django middleware reports an exception a view raises, and its DRF handler a 5xx DRF answers itself; 4xx
answers are expected and never sent. The SDK sends from its own background thread, so no response waits on it.

Only the error and where it happened leave the server: the middleware would add the signed-in player's email and
the address the request came from, and `strip_personal` takes both out, with the address's query string (a reset
token or a sign-in code rides there). Nothing else of the request (no headers beyond the browser's name, no body) is
sent.
"""

from typing import Any

from posthog import Posthog

PERSONAL = ("email", "$ip")


def strip_personal(tags: dict[str, Any]) -> dict[str, Any]:
    """The middleware's request properties less the player's email and address, and the page's query string."""
    kept = {key: value for key, value in tags.items() if key not in PERSONAL}
    if isinstance(kept.get("$current_url"), str):
        kept["$current_url"] = kept["$current_url"].split("?", 1)[0].split("#", 1)[0]
    return kept


def posthog_client(api_key: str, host: str) -> Posthog:
    """The one client the middleware and the DRF handler report through: no geolocation, short timeout."""
    return Posthog(api_key, host=host, disable_geoip=True, timeout=5)
