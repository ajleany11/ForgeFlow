from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import APIDesignerOverviewView, APIDesignerViewSet, ApiEndpointViewSet, ApiSchemaViewSet

router = SimpleRouter()
router.register(r'endpoints', ApiEndpointViewSet, basename='api-endpoint')
router.register(r'schemas', ApiSchemaViewSet, basename='api-schema')
router.register(r'', APIDesignerViewSet, basename='api-designer')

urlpatterns = [
    path('', APIDesignerOverviewView.as_view(), name='api_designer_overview'),
    path('', include(router.urls)),
]
