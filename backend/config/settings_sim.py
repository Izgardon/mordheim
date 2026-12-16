"""Settings for the campaign simulation (tools/simulate_campaign.py): the local ones, with the query counter first
and the rate limits off, so the script's pace isn't refused. Never used in production."""

from .settings import *  # noqa: F403
from .settings import MIDDLEWARE

MIDDLEWARE = ["tools.sim_middleware.QueryCountMiddleware", *MIDDLEWARE]
RATE_LIMIT_ENABLED = False
