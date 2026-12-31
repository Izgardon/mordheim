"""Searching the warband log (William, 7 Dec 2026: "spruce up the log ... so i could theoretically go and find
something i needed"): the `?q=` behind GET logs/.

A line's words are made in the browser from its payload, so the search reads what they are made of: every word of
`q` must be found, in any case, in one of the payload's text or number values (a unit's, item's or place's name, a
result, a price; never a key), in the entry's feature or type ("serious_injury"), or in the verb its line opens with
(`LINE_VERBS`, "recruited", "dismissed"). It is one filter on the page's own query, so a page costs no more."""

from django.db.models import Q, QuerySet
from django.db.models.expressions import RawSQL

from apps.warbands.models import WarbandLog

# the payload's text and number values, at any depth, as one JSON array's text: keys are never searched
VALUES_PATH = """'strict $.** ? (@.type() == "string" || @.type() == "number")'"""
PAYLOAD_VALUES = RawSQL(f'jsonb_path_query_array("warband_log"."json", {VALUES_PATH})::text', ())

# the words a line opens with in the browser (frontend data/log-formatters), by feature and type, else by feature
LINE_VERBS: dict[tuple[str, str] | str, str] = {
    ("personnel", "new_hero"): "recruited",
    ("personnel", "new_henchman"): "recruited",
    ("personnel", "new_henchmen_group"): "recruited formed",
    ("personnel", "new_henchmen_group_batch"): "recruited formed",
    ("personnel", "new_hireling"): "hired",
    ("personnel", "remove_hero"): "dismissed",
    ("personnel", "remove_hireling"): "dismissed",
    ("personnel", "remove_henchmen_group"): "dismissed disbanded",
    ("personnel", "unit_missing"): "will miss missing games",
    ("personnel", "unit_returns"): "is back returns",
    ("personnel", "stats_kept"): "kept stats",
    "advance": "levelled up gained advance",
    ("battle", "exploration"): "explored finding",
    ("personnel", "serious_injury"): "rolled serious injury",
    ("items", "sold"): "sold",
    ("resources", "sold"): "sold",
    ("items", "moved"): "moved",
    ("items", "discarded"): "discarded",
    ("loadout", "hero_skill"): "learned skill",
    ("loadout", "hireling_skill"): "learned skill",
    ("loadout", "hero_spell"): "learned spell",
    ("loadout", "hireling_spell"): "learned spell",
    ("loadout", "hero_special"): "gained",
    ("loadout", "hireling_special"): "gained",
    ("loadout", "hero_item"): "bought gave item",
    ("loadout", "hireling_item"): "bought gave item",
    ("loadout", "henchmen_item"): "bought gave item",
    ("loadout", "stash_item"): "bought added stash item",
    ("trade", "completed"): "traded giving",
    ("trading_action", "rarity roll"): "searched rare",
    ("battle", "finds"): "found lost",
    ("battle", "items_lost"): "lost dead",
    ("battle", "mounts_lost"): "lost",
    ("battle", "warnings"): "went ahead anyway despite",
}


def _verbs_match(word: str) -> Q:
    """The entries whose line opens with a verb holding `word`."""
    wanted = Q(pk__in=[])
    for key, verbs in LINE_VERBS.items():
        if word in verbs:
            wanted |= Q(feature=key) if isinstance(key, str) else Q(feature=key[0], entry_type=key[1])
    return wanted


def search_logs(rows: QuerySet[WarbandLog], text: str | None) -> QuerySet[WarbandLog]:
    """`rows` with every word of `text` found in a line's values, its feature or type, or its verbs."""
    words = (text or "").lower().split()
    if not words:
        return rows
    rows = rows.annotate(payload_values=PAYLOAD_VALUES)
    for word in words:
        rows = rows.filter(
            Q(payload_values__icontains=word)
            | Q(feature__icontains=word)
            | Q(entry_type__icontains=word)
            | _verbs_match(word)
        )
    return rows
