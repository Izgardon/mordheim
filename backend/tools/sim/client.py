"""The simulation's hands: one HTTP session per player against the local server, every answer measured.

Each call records its method, its path with ids blanked ("warbands/{id}/sheet/"), status, the server's query count and
times (the X-Query-Count, X-Query-Ms and X-Server-Ms headers of tools/sim_middleware.py), the battle turn it was made
in and its phase ("setup", "battle", "postbattle", "read", "extra"). A refusal is kept with the server's words;
`expect` marks one the script asked for on purpose.
"""

import re
import time
from dataclasses import dataclass, field
from typing import Any

import requests

PASSWORD = "sim-password-2026!"
ID = re.compile(r"/\d+(?=/|$)")
UUID = re.compile(r"/[0-9a-f]{8}-[0-9a-f-]{27}(?=/|$)")
CODE = re.compile(r"(?<=/shared/)[^/]+|(?<=/warbands/)[A-Z0-9]{8}")


def normalise(path: str) -> str:
    path = path.split("?")[0]
    return ID.sub("/{id}", UUID.sub("/{uuid}", "/" + path)).lstrip("/")


@dataclass
class Call:
    method: str
    path: str
    endpoint: str
    status: int
    queries: int
    query_ms: float
    server_ms: float
    wall_ms: float
    turn: int
    phase: str
    player: str
    detail: str = ""
    expected: bool = False


@dataclass
class Recorder:
    base: str
    calls: list[Call] = field(default_factory=list)
    turn: int = 0
    phase: str = "setup"


class Player:
    def __init__(self, recorder: Recorder, handle: str, email: str, name: str) -> None:
        self.rec, self.handle, self.email, self.name = recorder, handle, email, name
        self.session = requests.Session()
        self.token = ""
        self.user_id = 0
        self.warband_id = 0

    def register(self) -> None:
        body = {"email": self.email, "password": PASSWORD, "name": self.name}
        data = self.call("post", "auth/register/", body, auth=False)
        self.token = data["access"]
        me = self.get("auth/me/")
        self.user_id = me["id"]

    def call(self, method: str, path: str, body: Any = None, *, auth: bool = True, expect: bool = False) -> Any:
        headers = {"Authorization": f"Bearer {self.token}"} if auth and self.token else {}
        start = time.perf_counter()
        response = self.session.request(method.upper(), self.rec.base + path, json=body, headers=headers, timeout=120)
        wall = (time.perf_counter() - start) * 1000
        try:
            data = response.json()
        except ValueError:
            data = response.text
        detail = "" if response.status_code < 300 else str(data)[:600]
        self.rec.calls.append(
            Call(
                method.upper(),
                path,
                normalise(path),
                response.status_code,
                int(response.headers.get("X-Query-Count", -1)),
                float(response.headers.get("X-Query-Ms", 0)),
                float(response.headers.get("X-Server-Ms", 0)),
                wall,
                self.rec.turn,
                self.rec.phase,
                self.handle,
                detail,
                expect,
            )
        )
        if response.status_code >= 300 and not expect:
            raise Refusal(f"{method.upper()} {path} as {self.handle}: {response.status_code} {detail}", data)
        return data

    def get(self, path: str, **kw: Any) -> Any:
        return self.call("get", path, **kw)

    def post(self, path: str, body: Any = None, **kw: Any) -> Any:
        return self.call("post", path, body if body is not None else {}, **kw)

    def patch(self, path: str, body: Any, **kw: Any) -> Any:
        return self.call("patch", path, body, **kw)

    def put(self, path: str, body: Any, **kw: Any) -> Any:
        return self.call("put", path, body, **kw)

    def delete(self, path: str, **kw: Any) -> Any:
        return self.call("delete", path, **kw)


class Refusal(Exception):
    def __init__(self, message: str, data: Any) -> None:
        super().__init__(message)
        self.data = data
