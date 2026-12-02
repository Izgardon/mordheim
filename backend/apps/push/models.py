from django.conf import settings
from django.db import models


class PushSubscription(models.Model):
    """One browser or installed app a player turned notifications on in: what its push service gave it (`endpoint`
    and the keys a message is encrypted to), named for him by its user agent. A push service answering 404 or 410
    for it means the browser dropped it, and the row is deleted (apps.push.services.delivery)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_subscriptions")
    endpoint = models.CharField(max_length=1024, unique=True)
    p256dh = models.CharField(max_length=200)
    auth = models.CharField(max_length=100)
    label = models.CharField(max_length=60, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "push_subscription"

    def __str__(self) -> str:
        return f"push subscription {self.pk} of user {self.user_id}"


class PushPreferences(models.Model):
    """The kinds a player turned off (apps.push.kinds), so a kind added later is on for everyone. No row: all on."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True, related_name="push_preferences"
    )
    kinds_off = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = "push_preferences"

    def __str__(self) -> str:
        return f"push preferences of user {self.user_id}"
