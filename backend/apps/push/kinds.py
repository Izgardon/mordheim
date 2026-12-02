"""What a phone is told, kind by kind: the server words every push, and Account's switches list these kinds.

A bell notification's kind is its `Notification.notification_type`; `battle_ready` has no bell row (prebattle opening
is a realtime message only). Each kind words its push from the payload its notification carries and the campaign's
name, and opens a page of the app: a path on the frontend's own origin, which the service worker opens or focuses.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from apps.notifications.models import Notification

BATTLE_READY = "battle_ready"
TEST = "test"


@dataclass(frozen=True)
class Message:
    title: str
    body: str
    url: str
    tag: str  # a later push of the same tag replaces this one on the phone

    def as_data(self) -> dict[str, str]:
        return {"title": self.title, "body": self.body[:300], "url": self.url, "tag": self.tag}


Wording = Callable[[dict[str, Any], str], tuple[str, str, str]]


@dataclass(frozen=True)
class Kind:
    key: str
    label: str  # Account's switch
    word: Wording  # (payload, campaign name) -> (title, body, url)


def _text(payload: dict[str, Any], key: str, fallback: str) -> str:
    value = payload.get(key)
    return value.strip() if isinstance(value, str) and value.strip() else fallback


def _campaign_page(payload: dict[str, Any]) -> str:
    return f"/campaigns/{payload.get('campaign_id')}"


def _battle_invite(payload: dict[str, Any], campaign: str) -> tuple[str, str, str]:
    who = _text(payload, "created_by_user_label", "A player")
    scenario = _text(payload, "scenario", "a battle")
    return "Battle invitation", f"{who} invites you to {scenario} in {campaign}.", _campaign_page(payload)


def _battle_ready(payload: dict[str, Any], campaign: str) -> tuple[str, str, str]:
    scenario = _text(payload, "scenario", "your battle")
    url = f"/campaigns/{payload.get('campaign_id')}/battles/{payload.get('battle_id')}/prebattle"
    return "Battle ready", f"Everyone has accepted. Pre-battle is open for {scenario} in {campaign}.", url


def _result_request(payload: dict[str, Any], campaign: str) -> tuple[str, str, str]:
    who = _text(payload, "created_by_user_label", "A player")
    scenario = _text(payload, "scenario", "a battle")
    return (
        "Result to approve",
        f"{who} reported {scenario} in {campaign}. Approve or decline it.",
        _campaign_page(payload),
    )


def _trade_request(payload: dict[str, Any], campaign: str) -> tuple[str, str, str]:
    sender = payload.get("from_user") or {}
    who = _text(sender, "label", "A player") if isinstance(sender, dict) else "A player"
    return "Trade offer", f"{who} wants to trade with you in {campaign}.", _campaign_page(payload)


def _bounty_claim(payload: dict[str, Any], campaign: str) -> tuple[str, str, str]:
    who = _text(payload, "claimant_user_name", "A player")
    target = _text(payload, "target_name", "a hero")
    amount = payload.get("amount")
    bounty = f"{amount} gc bounty" if isinstance(amount, int) else "bounty"
    return "Bounty claim", f"{who} claims your {bounty} on {target} in {campaign}.", _campaign_page(payload)


# In Account's order
KINDS: dict[str, Kind] = {
    kind.key: kind
    for kind in (
        Kind(Notification.TYPE_BATTLE_INVITE, "Battle invitations", _battle_invite),
        Kind(BATTLE_READY, "Battle ready to set up", _battle_ready),
        Kind(Notification.TYPE_BATTLE_RESULT_REQUEST, "Results to approve", _result_request),
        Kind(Notification.TYPE_TRADE_REQUEST, "Trade offers", _trade_request),
        Kind(Notification.TYPE_BOUNTY_CLAIM, "Bounty claims", _bounty_claim),
    )
}


def message(kind: str, payload: dict[str, Any], campaign_name: str, reference: str) -> Message:
    title, body, url = KINDS[kind].word(payload, campaign_name or "your campaign")
    return Message(title, body, url, f"{kind}-{reference}")


TEST_MESSAGE = Message("Mordheim Chronicler", "Notifications are on for this device.", "/account", TEST)
