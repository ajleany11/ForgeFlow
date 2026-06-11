from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import APIDesignerViewSet

router = DefaultRouter()
router.register(r'', APIDesignerViewSet, basename='api-designer')

urlpatterns = [
    path('', include(router.urls)),
]
