from django.urls import path

from . import public_views, views

urlpatterns = [
    path("workshop/", views.WorkshopView.as_view(), name="workshop"),
    path("workshop/warbands/", views.WarbandWorkshopView.as_view(), name="workshop-warbands"),
    path("workshop/lists/", views.ListWorkshopView.as_view(), name="workshop-lists"),
    path("workshop/import/", views.ImportIntoWorkshopView.as_view(), name="workshop-import"),
    path("workshop/shared/<str:code>/", views.SharedView.as_view(), name="workshop-shared"),
    path("public/warbands/<str:code>/", public_views.PublicWarbandView.as_view(), name="public-warband"),
    path("public/lists/<str:code>/", public_views.PublicListView.as_view(), name="public-list"),
    path("warbands/<int:warband_id>/to-workshop/", views.WarbandToWorkshopView.as_view(), name="warband-to-workshop"),
    path(
        "warband-templates/<int:template_id>/to-workshop/",
        views.ListToWorkshopView.as_view(),
        name="warband-template-to-workshop",
    ),
    path(
        "campaigns/<int:campaign_id>/warbands/import/",
        views.CampaignWarbandImportView.as_view(),
        name="campaign-warband-import",
    ),
    path(
        "campaigns/<int:campaign_id>/warband-templates/import/",
        views.CampaignListImportView.as_view(),
        name="campaign-list-import",
    ),
]
