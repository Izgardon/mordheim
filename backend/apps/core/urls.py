from django.urls import path

from .catalogue.views import CatalogueArchivedView
from .views import HealthView, KeepAwakeView, SettingsView

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("keep-awake/", KeepAwakeView.as_view(), name="keep-awake"),
    path("settings/", SettingsView.as_view(), name="settings"),
    path(
        "campaigns/<int:campaign_id>/catalogue/archived/",
        CatalogueArchivedView.as_view(),
        name="campaigns-catalogue-archived",
    ),
]
