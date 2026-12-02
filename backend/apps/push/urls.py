from django.urls import path

from .views import PushSubscriptionView, PushTestView, PushUnsubscribeView, PushView

urlpatterns = [
    path("push/", PushView.as_view(), name="push"),
    path("push/subscriptions/", PushSubscriptionView.as_view(), name="push-subscriptions"),
    path("push/subscriptions/remove/", PushUnsubscribeView.as_view(), name="push-unsubscribe"),
    path("push/test/", PushTestView.as_view(), name="push-test"),
]
