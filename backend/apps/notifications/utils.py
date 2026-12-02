from django.utils import timezone

from apps.push.services.sending import notify

from .models import Notification


def create_notification(
    user_id: int,
    notification_type: str,
    reference_id: str,
    campaign_id: int,
    payload: dict,
) -> Notification:
    """The one place a bell notification is made (or opened again for the same reference). It also goes to the
    player's phones, after commit, unless he turned its kind off (apps.push)."""
    notification, _ = Notification.objects.update_or_create(
        user_id=user_id,
        notification_type=notification_type,
        reference_id=reference_id,
        defaults={
            "campaign_id": campaign_id,
            "payload": payload,
            "is_resolved": False,
            "resolved_at": None,
        },
    )
    notify([user_id], notification_type, payload, campaign_id, reference_id)
    return notification


def resolve_notification(user_id: int, notification_type: str, reference_id: str) -> None:
    Notification.objects.filter(
        user_id=user_id,
        notification_type=notification_type,
        reference_id=reference_id,
        is_resolved=False,
    ).update(is_resolved=True, resolved_at=timezone.now())


def resolve_notifications_for_reference(notification_type: str, reference_id: str) -> None:
    """Resolve all unresolved notifications for all users for a given reference."""
    Notification.objects.filter(
        notification_type=notification_type,
        reference_id=reference_id,
        is_resolved=False,
    ).update(is_resolved=True, resolved_at=timezone.now())
