"""The catalogue's views (design 0.29 for the catalogue, IMP-79): every catalogue route is one of these, given its
kind (kinds.py), on pass 4's `CampaignScopedView`.

A catalogue path doesn't name its campaign. A list reads `?campaign_id=` (none: the book, which needs only a
login), a create reads its body's `campaign_id` (none: 404), an entry its own campaign. A book entry is read by
anyone signed in; a write to it names the campaign it is for (`campaign_id` in the body or the query; none: 403),
where an edit makes or changes the campaign's version of it (versions.py) and a DELETE removes it from the campaign
(archive.py). Once the campaign is known, access is the campaign routes': a non-member 404 "Not found", a write to
an archived campaign 403 `campaign_archived`, then the method's rule: reading and `usage/` take membership;
creating, editing, reverting and restoring `edit_catalogue`; deleting `delete_catalogue` (decisions 4 and 5). A
method a view handles but `rules` doesn't name is refused (deny by default).

A workshop (apps/workshop; William, 26 Nov 2026: "New + edit own") writes only the kinds a warband's units use
(`in_workshop`), and there only its player's own entries: a write to a book entry (an edit, a removal, a Revert)
answers 403 `workshop_book_entry`, and it keeps no archive (Settings → Archived's read and Restore: 403
`workshop_no_archive`). The campaign payload's `edit_book_catalogue` and `archived_catalogue` flags say the same
(campaigns/access.py).
"""

from collections.abc import Mapping
from typing import Any, ClassVar

from django.db.models import Model
from django.http.response import HttpResponseBase
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.serializers import BaseSerializer

from apps.campaigns.errors import WorkshopBookEntry, WorkshopNoArchive
from apps.campaigns.in_play import InPlayScope, Ticked, in_play_rows
from apps.campaigns.permissions import parse_campaign_id
from apps.campaigns.views.base import CampaignScopedView
from apps.realtime.services import sender_socket_id

from . import archive, cache, names, sharing, versions
from .archived import archived_by_kind
from .hooks import CampaignRequired
from .kinds import CatalogueKindSpec
from .usage import count_usage
from .writes import catalogue_write

CATALOGUE_RULES = {
    "GET": "view",
    "POST": "edit_catalogue",
    "PUT": "edit_catalogue",
    "PATCH": "edit_catalogue",
    "DELETE": "delete_catalogue",
}
EDITS = frozenset({"PUT", "PATCH"})
ACTIONS = {"PUT": "edit", "PATCH": "edit", "DELETE": "delete"}


class CatalogueScopedView(CampaignScopedView):
    kind: ClassVar[CatalogueKindSpec]
    rules = CATALOGUE_RULES
    campaign_id: int | None = None  # None: the book

    def takes_workshop_writes(self) -> bool:
        """A workshop's player writes his own entries of the kinds his units use, as a campaign's editor does."""
        return self.kind.in_workshop

    def enter(self, method: str, campaign_id: int) -> None:
        """The caller's access to the campaign, then the method's rule."""
        self.campaign_id = campaign_id
        self.enter_campaign(method, campaign_id)
        self.check_rule(self.rules.get(method))

    def write_serializer(self, *args: Any, **kwargs: Any) -> BaseSerializer[Any]:
        """The kind's write serializer, its linked ids scoped to the campaign (SEC-07)."""
        assert self.kind.write_serializer is not None, f"{self.kind.key} is read-only"
        return self.kind.write_serializer(*args, context={"campaign_id": self.campaign_id}, **kwargs)

    def socket_id(self) -> str | None:
        """The writer's Pusher socket, which the write's `catalogue.changed` skips: it has the answer (BUG-80)."""
        return sender_socket_id(self.request)

    def stamp(self, serializer: BaseSerializer[Any]) -> None:
        """Who writes the entry, and when, saved with it for the badges' tooltip (CAT-NEW-03)."""
        if self.kind.versioned:
            serializer.validated_data.update(updated_by=self.request.user, updated_at=timezone.now())

    def answer(self, entry: Model) -> Any:
        """A write's answer: the entry as its detail reads it, with the write's `warnings` when it has any (hooks.py)."""
        kind = self.kind
        row = kind.hooks.detail_rows(kind).get(pk=entry.pk) if kind.reread else entry
        data = kind.entry_serializer(row).data
        warnings = getattr(entry, "write_warnings", None)
        return {**data, "warnings": warnings} if warnings else data


class CatalogueCollectionView(CatalogueScopedView):
    """A kind's list (GET) and create (POST)."""

    def access_extras(self, method: str) -> Mapping[str, Any] | None:
        """A list reads whether it may be the shared body with the caller's access (sharing.py)."""
        return sharing.shared_reads(self.kind) if method == "GET" else None

    def load_scope(self, method: str, **kwargs: Any) -> None:
        source = self.request.query_params if method == "GET" else self.request.data
        campaign_id = parse_campaign_id(source.get("campaign_id"))  # garbage is a 400 (BUG-79)
        if campaign_id is not None:
            self.enter(method, campaign_id)
        elif method != "GET":
            self.kind.hooks.missing_campaign()

    def list(self, request: Request) -> HttpResponseBase:
        """The kind's rows, filtered, then the book's or the campaign's (merge.py); answered from the cache
        while neither catalogue has changed (PERF-13). A campaign holding nothing of its own for the kind reads the
        body shared by every such campaign with its settings (sharing.py)."""
        shared = sharing.shared_scope(self.access) if self.campaign_id is not None else None
        if shared is not None:
            key = cache.shared_key(self.kind.key, shared[0].key, shared[1], request)
        else:
            campaign_settings = self.access.settings if self.campaign_id is not None else None
            version = campaign_settings.catalogue_version if campaign_settings else None
            key = cache.list_key(self.kind.key, self.campaign_id, version, request)
        hit = cache.cached_response(key) if key else None
        if hit is not None:
            return hit
        response = Response(self.list_data(request, shared[0] if shared else None))
        if key:
            response.add_post_render_callback(cache.remembered(key))
        return response

    def list_data(self, request: Request, shared: Ticked | None = None) -> Any:
        """The list's body; `shared`: a plain campaign's, computed from the book and those settings alone."""
        kind = self.kind
        rows = kind.hooks.rows(kind)
        for param, keeps in kind.filters.items():
            value = request.query_params.get(param)
            if value:
                rows = rows.filter(keeps(value.strip()))
        campaign_id = None if shared is not None else self.campaign_id
        scope: InPlayScope | None = shared if shared is not None else campaign_id
        listed = kind.hooks.listed(kind, rows, campaign_id, request.query_params, scope)
        if scope is not None and kind.versioned:  # whether each row is in play (grading phase 1)
            listed = in_play_rows(kind.model, listed, scope)
        serializer = kind.hooks.row_serializer(kind, request.query_params)
        return serializer(kind.hooks.read(listed, request.query_params), many=True).data

    def create(self, request: Request) -> Response:
        assert self.campaign_id is not None  # load_scope found it
        serializer = self.write_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)  # every field and linked id, before anything is written
        name = serializer.validated_data.get("name")
        if self.kind.named and name is not None:
            names.check_create(self.kind, self.campaign_id, name)  # 400 name_taken with the matches (CAT-TWEAK-02)
        self.stamp(serializer)
        with catalogue_write(self.kind, self.campaign_id, name, socket_id=self.socket_id()):
            entry = self.kind.hooks.create(serializer, self.campaign_id)
        return Response(self.answer(entry), status=status.HTTP_201_CREATED)


class CatalogueListView(CatalogueCollectionView):
    def get(self, request: Request) -> HttpResponseBase:
        return self.list(request)

    def post(self, request: Request) -> Response:
        return self.create(request)


def named_campaign(request: Request) -> int | None:
    """The campaign a write to a book entry is for: `campaign_id` in the body, else in the query (a DELETE)."""
    body = request.data.get("campaign_id") if hasattr(request.data, "get") else None
    return parse_campaign_id(body if body not in (None, "") else request.query_params.get("campaign_id"))


class CatalogueEntryView(CatalogueScopedView):
    """One entry: read (GET), edited (PUT, PATCH) or deleted (DELETE)."""

    entry: Any
    book_methods: ClassVar[frozenset[str]] = frozenset({"PUT", "PATCH", "DELETE"})  # a book entry's, for a campaign
    reads_detail: ClassVar[bool] = True  # GET reads the entry with what its detail shows
    actions: ClassVar[dict[str, str]] = ACTIONS  # method -> what `hooks.refuse_write` is asked about

    def load_scope(self, method: str, **kwargs: Any) -> None:
        kind = self.kind
        rows = kind.hooks.detail_rows(kind) if method == "GET" and self.reads_detail else kind.hooks.write_rows(kind)
        entry = rows.filter(pk=kwargs[kind.url_kwarg]).first()
        if entry is None:
            raise NotFound("Not found")
        self.entry = entry
        campaign_id = entry.campaign_id
        if campaign_id is None:  # the book: read by anyone signed in, written for one campaign
            campaign_id = named_campaign(self.request) if method in self.book_methods else None
            if campaign_id is None:
                if method == "GET":
                    return
                raise PermissionDenied("Forbidden")
        elif method in EDITS:
            kind.hooks.check_edit_body(self.request, entry)
        self.campaign_id = campaign_id
        self.enter_campaign(method, campaign_id)
        if self.access.workshop and method in self.actions:
            self.refuse_in_workshop(entry, self.actions[method])
        if method in self.actions:  # a book entry's too: a beast's Animal item is never written here
            kind.hooks.refuse_write(entry, self.actions[method])
        self.check_rule(self.rules.get(method))

    def refuse_in_workshop(self, entry: Any, action: str) -> None:
        """A workshop writes its player's own entries only, never reverts one to the book, and keeps no archive
        (William, 26 Nov 2026)."""
        if action == "restore":
            raise WorkshopNoArchive()
        if action == "revert" or entry.campaign_id is None or entry.replaces_id is not None:
            raise WorkshopBookEntry()

    def read(self) -> Response:
        return Response(self.kind.entry_serializer(self.entry).data)

    def edit(self, *, partial: bool) -> Response:
        """The fields an edit sends change; a list it sends replaces that list. A book entry's first edit in a
        campaign makes the campaign's version of it, which the answer is (CAT-TWEAK-01)."""
        assert self.campaign_id is not None  # the book itself is never written
        kind = self.kind
        serializer = self.write_serializer(self.entry, data=self.request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        name = serializer.validated_data.get("name")
        names.check_edit(kind, self.entry, self.campaign_id, name)  # its own name, or its book entry's, stays allowed
        self.stamp(serializer)
        allowed = [self.entry.pk, self.entry.replaces_id or self.entry.pk]
        with catalogue_write(kind, self.campaign_id, name, allowed, self.socket_id()):
            entry = versions.editable(kind, self.entry, self.campaign_id)
            serializer.instance = entry
            kind.hooks.update(entry, serializer)
        return Response(self.answer(entry))

    def destroy(self) -> Response:
        """A custom entry is deleted, or archived while something holds it (hidden, in a workshop); a book entry is
        removed for the campaign; a version is refused (409 use_revert): CAT-TWEAK-04, CAT-NEW-05."""
        assert self.campaign_id is not None
        user, socket = self.request.user, self.socket_id()
        body = archive.delete_entry(
            self.kind, self.entry, self.campaign_id, user, socket, workshop=self.access.workshop
        )
        return Response(status=status.HTTP_204_NO_CONTENT) if body is None else Response(body)


class CatalogueDetailView(CatalogueEntryView):
    def get(self, request: Request, **kwargs: Any) -> Response:
        return self.read()

    def patch(self, request: Request, **kwargs: Any) -> Response:
        return self.edit(partial=True)

    def delete(self, request: Request, **kwargs: Any) -> Response:
        return self.destroy()


class CatalogueRevertView(CatalogueEntryView):
    """POST <kind>/:id/revert/: the campaign's version goes and its copies go back to the book entry, keeping what was
    paid (CAT-TWEAK-01). A book id with `campaign_id` reverts the campaign's version of it (a list read before the
    edit). The answer is the book entry."""

    rules = {"POST": "edit_catalogue"}
    book_methods = frozenset({"POST"})
    actions = {"POST": "revert"}

    def post(self, request: Request, **kwargs: Any) -> Response:
        assert self.campaign_id is not None
        with catalogue_write(self.kind, self.campaign_id, socket_id=self.socket_id()):
            book = versions.revert(self.kind, self.entry, self.campaign_id)
        return Response(self.answer(book))


class CatalogueRestoreView(CatalogueEntryView):
    """POST <kind>/:id/restore/: an archived entry, or a book entry removed for the campaign (with `campaign_id`), is
    back in the campaign's lists (CAT-TWEAK-04, CAT-NEW-05). The answer is the entry."""

    rules = {"POST": "edit_catalogue"}
    book_methods = frozenset({"POST"})
    actions = {"POST": "restore"}

    def post(self, request: Request, **kwargs: Any) -> Response:
        assert self.campaign_id is not None
        archive.restore(self.kind, self.entry, self.campaign_id, self.socket_id())
        return Response(self.answer(self.entry))


class CatalogueUsageView(CatalogueEntryView):
    """GET <kind>/:id/usage/: how much of the campaign holds the entry, in the counts a delete answers with (a book
    entry's needs `?campaign_id=`)."""

    rules = {"GET": "view"}
    book_methods = frozenset({"GET"})
    reads_detail = False

    def get(self, request: Request, **kwargs: Any) -> Response:
        if self.campaign_id is None:
            raise CampaignRequired()
        return Response(count_usage(self.kind, self.entry.pk, self.campaign_id))


class CatalogueArchivedView(CampaignScopedView):
    """GET campaigns/<id>/catalogue/archived/: Settings → Archived, the campaign's archived and removed entries by
    kind (archived.py) for any member (`archived_catalogue`; Restore is each kind's `restore/`, `edit_catalogue`). A
    workshop keeps no archive: 403 `workshop_no_archive`."""

    rules = {"GET": "archived_catalogue"}

    def load_scope(self, method: str, **kwargs: Any) -> None:
        self.enter_campaign(method, kwargs["campaign_id"])
        if self.access.workshop:
            raise WorkshopNoArchive()
        self.check_rule(self.rules.get(method))

    def get(self, request: Request, campaign_id: int) -> Response:
        return Response({"kinds": archived_by_kind(campaign_id)})
