"""For the campaign simulation only (tools/simulate_campaign.py): each answer says how many queries it ran and how
long the server took, as X-Query-Count, X-Query-Ms and X-Server-Ms. Loaded by config/settings_sim.py, never in
production's settings."""

import time

from django.db import connection
from django.test.utils import CaptureQueriesContext


class QueryCountMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.perf_counter()
        with CaptureQueriesContext(connection) as queries:
            response = self.get_response(request)
        response["X-Server-Ms"] = f"{(time.perf_counter() - start) * 1000:.1f}"
        response["X-Query-Count"] = str(len(queries))
        response["X-Query-Ms"] = f"{sum(float(q['time']) for q in queries.captured_queries) * 1000:.1f}"
        return response
