from rest_framework import serializers


class SubscriptionKeysSerializer(serializers.Serializer):
    p256dh = serializers.CharField(max_length=200)
    auth = serializers.CharField(max_length=100)


class SubscriptionSerializer(serializers.Serializer):
    """What `PushSubscription.toJSON()` gives in the browser (its expirationTime is left out)."""

    endpoint = serializers.URLField(max_length=1024)
    keys = SubscriptionKeysSerializer()


class EndpointSerializer(serializers.Serializer):
    endpoint = serializers.CharField(max_length=1024)


class KindsSerializer(serializers.Serializer):
    kinds = serializers.DictField(child=serializers.BooleanField(), allow_empty=False)
