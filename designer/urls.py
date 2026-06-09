from django.urls import path

from .views import ArchitectureView

urlpatterns = [
    path('', ArchitectureView.as_view(), name='architecture'),
]
