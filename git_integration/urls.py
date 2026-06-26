from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import GitIntegrationViewSet

router = DefaultRouter()
router.register(r'', GitIntegrationViewSet, basename='git-integration')

urlpatterns = [
    path('', include(router.urls)),
]
