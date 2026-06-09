from django.urls import path

from .views import APIDesignerView

urlpatterns = [
    path('', APIDesignerView.as_view(), name='api_designer'),
]
