from django.urls import path

from .views import AccoladeListView

urlpatterns = [path("accolades/", AccoladeListView.as_view(), name="accolades")]
