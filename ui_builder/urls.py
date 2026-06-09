from django.urls import path

from .views import UIBuilderView

urlpatterns = [
    path('', UIBuilderView.as_view(), name='ui_builder'),
]
